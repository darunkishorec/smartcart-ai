import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, Loader2, QrCode, RefreshCw, ShoppingBag, Smartphone, XCircle } from 'lucide-react';
import QRCode from 'qrcode';
import { Badge, Button, Card } from '@smartcart/ui';
import type { CheckoutResponse, InvoiceResponse } from '@smartcart/api-client';
import { catalogService } from '../services/catalog.service';
import { api, customerTokenStore } from '../services/api';
import { ensureBackendSession, endBackendSession } from '../services/sessionSync.service';
import { cartTotals, useCartStore } from '../stores/cart.store';
import { useSessionStore } from '../stores/session.store';
import { formatPrice } from '../lib/constants';
import { ProductVisual } from '../components/ProductVisual';

type PayPhase =
  | 'idle'
  | 'creating'
  | 'waiting'
  | 'paired'
  | 'completed'
  | 'failed'
  | 'expired'
  | 'error';

const POLL_INTERVAL_MS = 3000;

export function CheckoutPage() {
  const items = useCartStore((s) => s.items);
  const clearCart = useCartStore((s) => s.clear);
  const session = useSessionStore((s) => s.session);
  const { data: products } = useQuery({
    queryKey: ['products'],
    queryFn: () => catalogService.listProducts(),
    staleTime: 60_000,
  });

  const [phase, setPhase] = useState<PayPhase>('idle');
  const [checkout, setCheckout] = useState<CheckoutResponse | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [txnRef, setTxnRef] = useState<string | null>(null);
  const [invoice, setInvoice] = useState<InvoiceResponse | null>(null);
  const [billQrDataUrl, setBillQrDataUrl] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const productById = new Map(products?.map((p) => [p.id, p]) ?? []);
  const lines = items.flatMap((item) => {
    const product = productById.get(item.productId);
    return product ? [{ item, product }] : [];
  });
  const { itemCount, subtotalMinor } = cartTotals(items);

  const stopPolling = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  useEffect(() => stopPolling, []);

  // Render the payment QR once the checkout exists.
  useEffect(() => {
    const payload = checkout?.paymentSession.qrPayload;
    if (!payload) {
      setQrDataUrl(null);
      return;
    }
    QRCode.toDataURL(payload, { width: 320, margin: 1, color: { dark: '#1c1917', light: '#ffffff' } })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [checkout]);

  // Poll payment-session status while waiting for SmartCart Pay.
  useEffect(() => {
    if (phase !== 'waiting' && phase !== 'paired') return;
    const paymentId = checkout?.paymentSession.id;
    if (!paymentId) return;

    const poll = async () => {
      try {
        const status = await api.payments.status(paymentId);
        if (status.transaction?.txnRef) setTxnRef(status.transaction.txnRef);
        if (status.status === 'PAIRED' && phase === 'waiting') setPhase('paired');
        if (status.status === 'COMPLETED') {
          stopPolling();
          setPhase('completed');
          clearCart();
          void endBackendSession();
        } else if (status.status === 'EXPIRED' || status.status === 'CANCELLED') {
          stopPolling();
          setPhase('expired');
        }
      } catch {
        /* transient — keep polling */
      }
    };
    poll();
    pollRef.current = setInterval(poll, POLL_INTERVAL_MS);
    return stopPolling;
  }, [phase, checkout, clearCart]);

  // Live updates over WebSocket; REST polling above remains as fallback.
  useEffect(() => {
    if ((phase !== 'waiting' && phase !== 'paired') || !checkout?.paymentSession?.id) return;
    const token = customerTokenStore.getAccessToken();
    if (!token) return;

    const url = api.payments.customerSocketUrl(checkout.paymentSession.id, token);
    let ws: WebSocket | null = null;
    let closed = false;
    let retry: ReturnType<typeof setTimeout> | undefined;

    const applyStatus = (status: string | undefined, orderStatus?: string | null) => {
      if (status === 'PAIRED') setPhase((p) => (p === 'waiting' ? 'paired' : p));
      else if (status === 'COMPLETED' || orderStatus === 'PAID') {
        setPhase('completed');
        clearCart();
        void endBackendSession();
      } else if (status === 'FAILED') {
        setPhase('failed');
      } else if (status === 'EXPIRED' || status === 'CANCELLED') {
        setPhase('expired');
      }
    };

    const connect = () => {
      if (closed) return;
      ws = new WebSocket(url);
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type?: string;
            status?: string;
            orderStatus?: string | null;
            txnRef?: string;
          };
          if (msg.type === 'ping') return;
          if (msg.txnRef) setTxnRef(msg.txnRef);
          if (msg.type === 'payment.paired') applyStatus('PAIRED');
          else if (msg.type === 'payment.completed') applyStatus('COMPLETED');
          else if (msg.type === 'payment.failed') applyStatus('FAILED');
          else if (msg.type === 'payment.cancelled') applyStatus('CANCELLED');
          else applyStatus(msg.status, msg.orderStatus);
        } catch {
          /* ignore malformed frames */
        }
      };
      ws.onclose = () => {
        if (!closed) retry = setTimeout(connect, 3000);
      };
    };
    connect();

    return () => {
      closed = true;
      if (retry) clearTimeout(retry);
      ws?.close();
    };
  }, [phase, checkout, clearCart]);

  // Once paid, fetch the GST invoice and render its bill QR.
  useEffect(() => {
    const paymentId = checkout?.paymentSession?.id;
    if (phase !== 'completed' || !paymentId || invoice) return;
    api.payments
      .invoice(paymentId)
      .then(async (inv) => {
        setInvoice(inv);
        const url = await QRCode.toDataURL(inv.billQrPayload, {
          width: 200,
          margin: 1,
          color: { dark: '#1c1917', light: '#ffffff' },
        });
        setBillQrDataUrl(url);
      })
      .catch(() => {
        /* invoice endpoint unavailable — payment still confirmed */
      });
  }, [phase, checkout, invoice]);

  const startPayment = async () => {
    setPhase('creating');
    setError(null);
    try {
      const sessionId = await ensureBackendSession();
      if (!sessionId) {
        setError('Checkout backend is unavailable. Please check your connection and try again.');
        setPhase('error');
        return;
      }
      const result = await api.orders.checkout(sessionId);
      setCheckout(result);
        setPhase('waiting');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start checkout');
      setPhase('error');
    }
  };

  const resetPayment = () => {
    stopPolling();
    setCheckout(null);
    setQrDataUrl(null);
    setPhase('idle');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="mx-auto max-w-2xl space-y-6"
    >
      <header>
        <Link
          to="/shop"
          className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Continue shopping
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Review & Checkout</h1>
        {session && (
          <p className="mt-1 text-sm text-muted">
            Trolley {session.trolleyId} · Session {session.id.slice(0, 8)}
          </p>
        )}
      </header>

      {lines.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 p-10 text-center">
          <ShoppingBag className="h-10 w-10 text-muted-subtle" strokeWidth={1.4} />
          <div>
            <p className="font-medium">Nothing to check out yet</p>
            <p className="mt-1 text-sm text-muted">
              Scan or browse products to build your cart.
            </p>
          </div>
          <Link to="/shop">
            <Button variant="outline">Browse catalog</Button>
          </Link>
        </Card>
      ) : (
        <>
          {/* Items */}
          <Card className="divide-y divide-border">
            {lines.map(({ item, product }) => (
              <div key={item.productId} className="flex items-center gap-4 p-4">
                <ProductVisual product={product} className="h-14 w-14 shrink-0 rounded-xl" iconClassName="h-6 w-6" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{product.name}</p>
                  <p className="text-xs text-muted">
                    {formatPrice(product.priceMinor)} × {item.quantity}
                  </p>
                </div>
                <span className="text-sm font-semibold tabular-nums">
                  {formatPrice(product.priceMinor * item.quantity)}
                </span>
              </div>
            ))}
          </Card>

          {/* Totals */}
          <Card className="space-y-3 p-5">
            <div className="flex justify-between text-sm">
              <span className="text-muted">{itemCount} items</span>
              <span className="tabular-nums">{formatPrice(subtotalMinor)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-3">
              <span className="font-semibold">Estimated total</span>
              <span className="text-lg font-semibold tabular-nums">
                {formatPrice(subtotalMinor)}
              </span>
            </div>
            <p className="text-xs text-muted">
              Final total including GST is confirmed by the server at checkout.
            </p>
          </Card>

          {/* SmartCart Pay */}
          <Card className="p-5">
            <div className="flex items-start gap-3">
              <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-primary" strokeWidth={1.8} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">Pay with SmartCart Pay</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Scan the QR below with the SmartCart Pay app on your phone.
                  The exact amount — including GST — is verified by the server.
                </p>

                {phase === 'idle' && (
                  <Button className="mt-4 w-full sm:w-auto" onClick={startPayment}>
                    Generate payment QR
                  </Button>
                )}

                {phase === 'creating' && (
                  <div className="mt-4 flex items-center gap-2 text-sm text-muted">
                    <Loader2 className="h-4 w-4 animate-spin" /> Creating secure checkout…
                  </div>
                )}

                {phase === 'error' && (
                  <div className="mt-4">
                    <p className="flex items-center gap-1.5 text-sm text-danger">
                      <XCircle className="h-4 w-4" /> {error}
                    </p>
                    <Button variant="outline" className="mt-3" onClick={resetPayment}>
                      Try again
                    </Button>
                  </div>
                )}

                {(phase === 'waiting' || phase === 'paired') && checkout && (
                  <div className="mt-5 flex flex-col items-center">
                    <div className="rounded-2xl border border-border bg-white p-4">
                      {qrDataUrl ? (
                        <img src={qrDataUrl} alt="SmartCart Pay checkout QR" className="h-56 w-56" />
                      ) : (
                        <div className="flex h-56 w-56 items-center justify-center">
                          <Loader2 className="h-8 w-8 animate-spin text-muted" />
                        </div>
                      )}
                    </div>

                    <div className="mt-4 w-full rounded-xl bg-fill px-4 py-3 text-center">
                      <p className="text-lg font-semibold tabular-nums">
                        {formatPrice(checkout.totalMinor)}
                      </p>
                      <p className="text-xs text-muted">
                        Order {checkout.orderNumber} · incl. GST {formatPrice(Number(checkout.tax) * 100)}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center gap-2 text-sm">
                      {phase === 'paired' ? (
                        <>
                          <CheckCircle2 className="h-4 w-4 text-success" />
                          <span className="font-medium text-success">
                            SmartCart Pay connected — complete payment on your phone
                          </span>
                        </>
                      ) : (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-primary" />
                          <span className="text-muted">Waiting for SmartCart Pay to scan…</span>
                        </>
                      )}
                    </div>

                    <p className="mt-1 text-xs text-muted">
                      QR expires {new Date(checkout.paymentSession.expiresAt).toLocaleTimeString()}
                    </p>

                    <Button variant="outline" className="mt-4" onClick={resetPayment}>
                      <RefreshCw className="mr-1.5 h-4 w-4" /> Cancel &amp; generate new QR
                    </Button>
                  </div>
                )}

                {phase === 'failed' && (
                  <div className="mt-4">
                    <p className="flex items-center gap-1.5 text-sm text-danger">
                      <XCircle className="h-4 w-4" /> Payment failed on the customer&apos;s device.
                    </p>
                    <Button className="mt-3" onClick={resetPayment}>
                      Generate new QR
                    </Button>
                  </div>
                )}

                {phase === 'expired' && (
                  <div className="mt-4">
                    <p className="flex items-center gap-1.5 text-sm text-warning">
                      <QrCode className="h-4 w-4" /> This checkout QR expired or was cancelled.
                    </p>
                    <Button className="mt-3" onClick={resetPayment}>
                      Generate new QR
                    </Button>
                  </div>
                )}

                {phase === 'completed' && (
                  <div className="mt-4">
                    <p className="flex items-center gap-2 text-sm font-medium text-success">
                      <CheckCircle2 className="h-5 w-5" /> Payment confirmed — order {checkout?.orderNumber} is paid.
                    </p>
                    {txnRef && (
                      <p className="mt-1.5 font-mono text-xs text-muted">
                        Transaction ref: {txnRef}
                      </p>
                    )}
                    {invoice && (
                      <div className="mt-4 flex items-center gap-4 rounded-xl border border-border bg-fill p-3">
                        {billQrDataUrl && (
                          <img
                            src={billQrDataUrl}
                            alt="Bill verification QR"
                            className="h-24 w-24 rounded-lg bg-white p-1"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold">GST invoice {invoice.invoiceNumber}</p>
                          <p className="mt-0.5 text-xs text-muted">
                            {invoice.storeName} · {invoice.orderNumber}
                          </p>
                          <p className="mt-1 text-xs font-semibold tabular-nums">
                            {formatPrice(invoice.totalMinor)} incl. GST
                          </p>
                          <p className="mt-1 text-[11px] text-muted">
                            Scan the QR to verify this bill
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </Card>

          <Badge variant="secondary" className="mx-auto block w-fit">
            Prices re-validated against store data at payment time
          </Badge>
        </>
      )}
    </motion.div>
  );
}
