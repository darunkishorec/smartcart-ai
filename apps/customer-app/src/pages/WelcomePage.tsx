/**
 * WelcomePage — SmartCart AI lockscreen / onboarding gate.
 *
 * Left panel: 836×941 green brand panel (SVG) with animated trolleys
 *             on exact Figma road paths.
 * Right panel: form card matching Figma spec exactly.
 *
 * Assets downloaded from Figma MCP (node 27-2) and stored locally.
 */
import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useAnimationFrame } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { STORE_INFO } from '../lib/constants';
import { validateMobile, validateName } from '../lib/validation';
import { startShopping } from '../services/onboarding.service';
import { useCustomerStore } from '../stores/customer.store';
import { useToastStore } from '../stores/toast.store';

// ── Figma assets (downloaded from Figma MCP, never use temp URLs) ─────────────
import shopperWhite  from '../assets/login/shopper-white.png';
import shopperOrange from '../assets/login/shopper-orange.png';
import iconCart      from '../assets/login/icon-cart.svg';
import iconBarcode   from '../assets/login/icon-barcode.svg';
import iconLocation  from '../assets/login/icon-location.svg';
import iconQr        from '../assets/login/icon-qr.svg';
import iconStore     from '../assets/login/icon-store.svg';
import iconUser      from '../assets/login/icon-user.svg';
import chevronSvg    from '../assets/login/chevron.svg';

// ─────────────────────────────────────────────────────────────────────────────
// Road path constants — exact path data from Figma SVG assets.
//
// Both road SVGs use a 1088×1185 viewBox and are rendered inside the 836×941
// brand panel at offset (RX=-126, RY=-122).
//
// Panel-space = road-SVG-space + (RX, RY):
//   TOP start:  (516, -122) — enters from top edge
//   TOP end:    (962,  246) — exits right edge
//   BOT start:  (462, 1063) — enters from bottom edge
//   BOT end:   (-126,  671) — exits left edge
//
// Chevron tangent angles (computed from bezier derivatives):
//   TOP  road: single chevron at seg3 t≈0.5 → angle ≈ +17.7°
//   BOT  road: chevron 1 at seg2 t≈0.5 → angle ≈ -125.3°
//              chevron 2 at seg3 t≈0.5 → angle ≈ -166.4°
// ─────────────────────────────────────────────────────────────────────────────
const TOP_PATH    = 'M642 0V122C642 187.243 675.714 249.814 735.726 295.948C795.737 342.082 877.131 368 962 368H1088';
const BOTTOM_PATH = 'M588 1185V1063C588 991.392 539.325 922.716 452.683 872.081C366.042 821.446 248.53 793 126 793H0';

// Offset to convert road-SVG space → panel space
const RX = -126;
const RY = -122;

// ─────────────────────────────────────────────────────────────────────────────
// PathChevron — renders a direction chevron at an exact fraction along a path,
// rotated to follow the path tangent. Rendered entirely in road-SVG space
// (the caller wraps it in a translate(RX,RY) group).
// ─────────────────────────────────────────────────────────────────────────────
interface PathChevronProps {
  pathD: string;
  /** Fraction [0,1] along the path where the chevron centre should sit */
  fraction: number;
  /** Width of the chevron SVG asset */
  cw?: number;
  /** Height of the chevron SVG asset */
  ch?: number;
  /**
   * Extra rotation added on top of the tangent angle.
   * Use 180 when the road travels opposite to the chevron's natural → direction.
   */
  extraRotation?: number;
}

function PathChevron({ pathD, fraction, cw = 53, ch = 48, extraRotation = 0 }: PathChevronProps) {
  const [transform, setTransform] = useState('');

  useEffect(() => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;width:0;height:0;overflow:hidden';
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', pathD);
    svg.appendChild(p);
    document.body.appendChild(svg);

    const tl    = p.getTotalLength();
    const len   = fraction * tl;
    const pt    = p.getPointAtLength(len);
    const step  = Math.min(2, tl * 0.004);
    const ptA   = p.getPointAtLength(Math.min(len + step, tl - 0.01));
    const angle = Math.atan2(ptA.y - pt.y, ptA.x - pt.x) * (180 / Math.PI) + extraRotation;

    // Centre the chevron image on the path point, then rotate around its own centre
    const ix = pt.x - cw / 2;
    const iy = pt.y - ch / 2;
    setTransform(`translate(${ix},${iy}) rotate(${angle},${cw / 2},${ch / 2})`);

    document.body.removeChild(svg);
  }, [pathD, fraction, cw, ch, extraRotation]);

  if (!transform) return null;
  return <image href={chevronSvg} width={cw} height={ch} transform={transform} />;
}

// ─────────────────────────────────────────────────────────────────────────────
// AnimatedTrolley — SVG <image> that follows a road path each rAF.
// All measurement is done in road-SVG space; offsetX/Y shift the result
// into panel space.
// ─────────────────────────────────────────────────────────────────────────────
interface TrolleyProps {
  pathD: string;
  offsetX: number;
  offsetY: number;
  duration: number;
  initialOffset?: number;
  href: string;
  w: number;
  h: number;
}

function AnimatedTrolley({
  pathD, offsetX, offsetY,
  duration, initialOffset = 0,
  href, w, h,
}: TrolleyProps) {
  const imgRef   = useRef<SVGImageElement>(null);
  const pathRef  = useRef<SVGPathElement | null>(null);
  const totalLen = useRef(0);
  // Store the absolute start time so the loop is perfectly continuous
  const startTime = useRef<number | null>(null);

  useEffect(() => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.style.cssText =
      'position:absolute;visibility:hidden;pointer-events:none;width:0;height:0;overflow:hidden';
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', pathD);
    svg.appendChild(p);
    document.body.appendChild(svg);
    pathRef.current = p;
    totalLen.current = p.getTotalLength();
    // Reset start time so the offset applies from the new path
    startTime.current = null;
    return () => {
      document.body.removeChild(svg);
    };
  }, [pathD]);

  // Memoised frame handler — avoids recreating on every render
  const frame = useCallback((time: number) => {
    if (!imgRef.current || !pathRef.current || totalLen.current === 0) return;
    if (startTime.current === null) startTime.current = time;

    const tl   = totalLen.current;
    // Normalised [0,1) position along path, with phase offset
    const frac = ((time - startTime.current) / (duration * 1000) + initialOffset) % 1;
    const len  = frac * tl;

    // Sample current point and a point just ahead for tangent direction
    const delta  = Math.min(2, tl * 0.004);
    // Clamp to avoid wrapping artefacts at the seam
    const lenAdv = Math.min(len + delta, tl - 0.01);

    const pt   = pathRef.current.getPointAtLength(len);
    const ptA  = pathRef.current.getPointAtLength(lenAdv);

    // Transform road-SVG coords → panel-SVG coords
    const px  = pt.x  + offsetX;
    const py  = pt.y  + offsetY;
    const pax = ptA.x + offsetX;
    const pay = ptA.y + offsetY;

    // Tangent-based rotation angle
    const angle = Math.atan2(pay - py, pax - px) * (180 / Math.PI);

    // Centre the image on the path point
    imgRef.current.setAttribute('x', String(px - w / 2));
    imgRef.current.setAttribute('y', String(py - h / 2));
    // Rotate around the image centre (= path point)
    imgRef.current.setAttribute('transform', `rotate(${angle},${px},${py})`);
  }, [duration, initialOffset, offsetX, offsetY, w, h]);

  useAnimationFrame(frame);

  return (
    <image
      ref={imgRef}
      href={href}
      width={w}
      height={h}
      style={{ filter: 'drop-shadow(0px 5px 9px rgba(0,62,45,0.4))' }}
    />
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// RoadLayer — renders the 5-stroke road fill + dashed centre line
// ─────────────────────────────────────────────────────────────────────────────
function RoadLayer({ d }: { d: string }) {
  return (
    <>
      <path d={d} strokeWidth="100" stroke="#97FFDD" strokeOpacity="0.49" fill="none" strokeLinecap="round" />
      <path d={d} strokeWidth="94"  stroke="#5EECC1" strokeOpacity="0.35" fill="none" strokeLinecap="round" />
      <path d={d} strokeWidth="87"  stroke="#088064" strokeOpacity="0.46" fill="none" strokeLinecap="round" />
      <path d={d} strokeWidth="77"  stroke="#C1FFE6" strokeOpacity="0.09" fill="none" strokeLinecap="round" />
      <path d={d} strokeWidth="53"  stroke="#E1FFEF" strokeOpacity="0.06" fill="none" strokeLinecap="round" />
      {/* Dashed centre line */}
      <path d={d} strokeWidth="2.5" stroke="#EBFFF6" strokeOpacity="0.55"
        fill="none" strokeLinecap="round" strokeDasharray="14 10" />
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// BrandPanel — the full 836×941 green left panel as a single SVG
// ─────────────────────────────────────────────────────────────────────────────
function BrandPanel() {
  const roadTransform = `translate(${RX},${RY})`;

  return (
    <svg
      viewBox="0 0 836 941"
      preserveAspectRatio="xMidYMid slice"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        {/* Panel background gradient — Figma: 103° #046851 → #07936d */}
        <linearGradient id="sc-bg" x1="0.054" y1="0" x2="0.955" y2="0.97">
          <stop offset="0%"   stopColor="#046851" />
          <stop offset="100%" stopColor="#07936d" />
        </linearGradient>
        {/* Logo + feature icon gradient — Figma: #39b996 → #149675 */}
        <linearGradient id="sc-green" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="5.4%"  stopColor="#39b996" />
          <stop offset="95.5%" stopColor="#149675" />
        </linearGradient>
        {/* Hard clip so road strokes never bleed outside the panel */}
        <clipPath id="sc-clip">
          <rect width="836" height="941" />
        </clipPath>
      </defs>

      {/* ── Background ── */}
      <rect width="836" height="941" fill="url(#sc-bg)" />

      {/* Subtle decorative arc — from bg-sweep.svg */}
      <path
        d="M82 682C320 819 754 790 849 405"
        stroke="#72E9BF" strokeOpacity="0.07" strokeWidth="55" fill="none"
      />

      {/* ── ROADS (clipped to panel bounds) ── */}
      <g clipPath="url(#sc-clip)">

        {/* TOP road fill + centre dashes */}
        <g transform={roadTransform}>
          <RoadLayer d={TOP_PATH} />
        </g>

        {/* TOP road chevron — tangent-aligned, fraction=0.72 lands on the visible lower curve */}
        <g transform={roadTransform}>
          <PathChevron pathD={TOP_PATH} fraction={0.72} />
        </g>

        {/* TOP road animated trolley (white shopper)
            initialOffset=0.55 → starts in the visible mid-arc area */}
        <AnimatedTrolley
          pathD={TOP_PATH} offsetX={RX} offsetY={RY}
          duration={9} initialOffset={0.55}
          href={shopperWhite} w={162} h={82}
        />

        {/* BOTTOM road fill + centre dashes */}
        <g transform={roadTransform}>
          <RoadLayer d={BOTTOM_PATH} />
        </g>

        {/* BOTTOM road chevrons — extraRotation=180 flips >> to point in travel direction
            (bottom road travels from bottom-right → top-left, opposite to chevron's → orientation) */}
        <g transform={roadTransform}>
          {/* Chevron 1 — first curved section (~40% along path) */}
          <PathChevron pathD={BOTTOM_PATH} fraction={0.40} extraRotation={180} />
          {/* Chevron 2 — second curved section (~65% along path) */}
          <PathChevron pathD={BOTTOM_PATH} fraction={0.65} extraRotation={180} />
        </g>

        {/* BOTTOM road animated trolley (orange shopper)
            initialOffset=0.38 → starts at the visible curved portion */}
        <AnimatedTrolley
          pathD={BOTTOM_PATH} offsetX={RX} offsetY={RY}
          duration={11} initialOffset={0.38}
          href={shopperOrange} w={162} h={82}
        />
      </g>

      {/* ── Logo — Figma: x=53, y=49, box 74×67 r=21 ── */}
      <rect x="53" y="49" width="74" height="67" rx="21" fill="url(#sc-green)" />
      <image href={iconCart} x="69" y="61.5" width="42" height="42" />
      <text x="146" y="88"
        fontFamily="Inter,sans-serif" fontSize="29" fontWeight="700" fill="white">
        SmartCart AI
      </text>
      <text x="146" y="113"
        fontFamily="Inter,sans-serif" fontSize="19" fontWeight="600" fill="white">
        Cashierless Shopping
      </text>

      {/* ── Headline — Figma: frame x=70 y=276 ── */}
      <text x="70" y="334"
        fontFamily="Inter,sans-serif" fontSize="48" fontWeight="800" fill="white">
        Scan. Shop. Walk out.
      </text>
      <text x="70" y="373"
        fontFamily="Inter,sans-serif" fontSize="24" fontWeight="500"
        fill="rgba(255,255,255,0.88)">
        No queues. No cashier. Just grab and go.
      </text>

      {/* ── Feature rows — Figma: y start=407, row h=49, gap=10 ── */}
      {/* Row 1 — Barcode */}
      <rect x="70" y="407" width="60" height="49" rx="17" fill="url(#sc-green)" />
      <image href={iconBarcode} x="84.5" y="416" width="31" height="31" />
      <text x="149" y="437"
        fontFamily="Inter,sans-serif" fontSize="19" fontWeight="600" fill="white">
        Scan real product barcodes with your trolley camera
      </text>

      {/* Row 2 — Location */}
      <rect x="70" y="466" width="60" height="49" rx="17" fill="url(#sc-green)" />
      <image href={iconLocation} x="84.5" y="475" width="31" height="31" />
      <text x="149" y="496"
        fontFamily="Inter,sans-serif" fontSize="19" fontWeight="600" fill="white">
        Navigate the store map to find every item
      </text>

      {/* Row 3 — QR */}
      <rect x="70" y="525" width="60" height="49" rx="17" fill="url(#sc-green)" />
      <image href={iconQr} x="84.5" y="534" width="31" height="31" />
      <text x="149" y="555"
        fontFamily="Inter,sans-serif" fontSize="19" fontWeight="600" fill="white">
        Check out digitally with a QR exit pass
      </text>

      {/* ── Store footer — Figma: x=53, y=869 ── */}
      <image href={iconStore} x="53" y="869" width="22" height="22" />
      <text x="84" y="885"
        fontFamily="Inter,sans-serif" fontSize="16" fontWeight="600"
        fill="rgba(255,255,255,0.65)">
        {STORE_INFO.name} · {STORE_INFO.branch}
      </text>
    </svg>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// WelcomePage
// ─────────────────────────────────────────────────────────────────────────────
export function WelcomePage() {
  const navigate   = useNavigate();
  const pushToast  = useToastStore((s) => s.push);
  const existing   = useCustomerStore((s) => s.customer);

  const [name,       setName]       = useState(existing?.name ?? '');
  const [mobile,     setMobile]     = useState(existing?.mobile ?? '');
  const [trolleyId,  setTrolleyId]  = useState('A-102');
  const [errors,     setErrors]     = useState<{ name?: string; mobile?: string }>({});
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const n = validateName(name);
    const m = validateMobile(mobile);
    setErrors({ name: n.ok ? undefined : n.error, mobile: m.ok ? undefined : m.error });
    if (!n.ok || !m.ok || !n.value || !m.value) return;

    setSubmitting(true);
    try {
      const { mode } = await startShopping({ name: n.value, mobile: m.value, trolleyId });
      pushToast({
        kind: 'success',
        title: `Welcome, ${n.value.split(' ')[0]}!`,
        description: mode === 'live'
          ? 'Your shopping session is live — happy shopping!'
          : 'Session started in offline mode — catalog works locally.',
      });
      navigate('/shop', { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  // Shared input style — matches Figma exactly
  const inp: React.CSSProperties = {
    height: 50,
    backgroundColor: '#fcfcfd',
    border: '1.35px solid #e0e2e6',
    borderRadius: 19,
    boxShadow: '0px 2px 3px 0px rgba(35,44,56,0.04)',
    padding: '0 16px',
    fontFamily: 'Inter,sans-serif',
    fontSize: 19,
    fontWeight: 400,
    color: '#101116',
    outline: 'none',
    boxSizing: 'border-box',
    width: '100%',
    display: 'block',
    transition: 'border-color 150ms',
  };

  const onFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    e.currentTarget.style.borderColor = '#059669';
  };
  const onBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    e.currentTarget.style.borderColor = '#e0e2e6';
  };

  return (
    <>
      {/* ── Scoped layout CSS ── */}
      <style>{`
        .sc-page {
          display: flex;
          width: 100%;
          min-height: 100dvh;
          overflow: hidden;
        }
        /* Left brand panel: hidden on mobile */
        .sc-brand {
          display: none;
        }
        /* Mobile brand bar: shown only on mobile */
        .sc-mobile-bar {
          display: flex;
        }
        @media (min-width: 1024px) {
          .sc-brand {
            display: block;
            position: relative;
            width: 50%;
            flex-shrink: 0;
            min-height: 100dvh;
            background-color: #046851;
            overflow: hidden;
          }
          .sc-mobile-bar {
            display: none;
          }
        }
      `}</style>

      <div className="sc-page">

        {/* ── LEFT: green brand panel ── */}
        <div className="sc-brand">
          <BrandPanel />
        </div>

        {/* ── RIGHT: form panel — Figma bg #f6f6f7 ── */}
        <div style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#f6f6f7',
          minHeight: '100dvh',
          padding: '40px 24px',
          position: 'relative',
        }}>

          {/* Mobile brand bar — hidden on desktop via .sc-mobile-bar */}
          <div className="sc-mobile-bar" style={{
            position: 'absolute',
            top: 0, left: 0, right: 0,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
            padding: '20px 24px',
          }}>
            <div style={{
              width: 40, height: 40, borderRadius: 13,
              background: 'linear-gradient(107deg,#39b996 5%,#149675 95%)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <img src={iconCart} alt="" style={{ width: 24, height: 24 }} />
            </div>
            <span style={{ fontSize: 17, fontWeight: 700, color: '#101116' }}>SmartCart AI</span>
          </div>

          {/* Login card wrapper */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            style={{ width: '100%', maxWidth: 614 }}
          >
            {/*
              Login card — Figma exact spec:
                bg: #fdfdfe
                border: 1.35px solid #e1e2e5
                border-radius: 30px
                padding: 36px 44px 32px 46px
                shadow: 0 2 4 rgba(20,26,34,.04) + 0 8 20 rgba(20,26,34,.08)
            */}
            <div style={{
              backgroundColor: '#fdfdfe',
              border: '1.35px solid #e1e2e5',
              borderRadius: 30,
              boxShadow: '0px 2px 4px 0px rgba(20,26,34,0.04), 0px 8px 20px 0px rgba(20,26,34,0.08)',
              padding: '36px 44px 32px 46px',
              display: 'flex',
              flexDirection: 'column',
              gap: 20,
            }}>

              {/* ── Form introduction ── */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <p style={{
                  fontFamily: 'Inter,sans-serif', fontSize: 27, fontWeight: 700,
                  lineHeight: '34px', color: '#101116', margin: 0,
                }}>
                  Welcome to SmartCart
                </p>
                <p style={{
                  fontFamily: 'Inter,sans-serif', fontSize: 19, fontWeight: 400,
                  lineHeight: '27px', color: '#494d5a', margin: 0,
                }}>
                  Tell us who you are to start your shopping session. Your
                  details stay on this device — no password needed.
                </p>
              </div>

              {/* ── Form fields ── */}
              <form
                onSubmit={handleSubmit}
                style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
                noValidate
              >
                {/* Full name */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <img src={iconUser} alt="" style={{ width: 17, height: 17 }} />
                    <label
                      htmlFor="cust-name"
                      style={{
                        fontFamily: 'Inter,sans-serif', fontSize: 16, fontWeight: 500,
                        color: '#454a55', lineHeight: '22px', cursor: 'pointer',
                      }}
                    >
                      Full name
                    </label>
                  </div>
                  <input
                    id="cust-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Karthik Sharma"
                    autoComplete="name"
                    autoFocus
                    style={inp}
                    onFocus={onFocus}
                    onBlur={onBlur}
                  />
                  {errors.name && (
                    <p style={{ fontSize: 13, color: '#dc2626', margin: 0 }}>{errors.name}</p>
                  )}
                </div>

                {/* Mobile number */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <label
                    htmlFor="cust-mobile"
                    style={{
                      fontFamily: 'Inter,sans-serif', fontSize: 16, fontWeight: 500,
                      color: '#454a55', lineHeight: '21px',
                    }}
                  >
                    Mobile number
                  </label>
                  <div style={{ display: 'flex', gap: 5 }}>
                    {/* +91 country code — Figma: bg #f7f7f8, w=62, h=50, r=19 */}
                    <div style={{
                      width: 62, height: 50, flexShrink: 0,
                      backgroundColor: '#f7f7f8',
                      border: '1.35px solid #e0e2e6',
                      borderRadius: 19,
                      boxShadow: '0px 2px 3px 0px rgba(35,44,56,0.04)',
                      display: 'flex', alignItems: 'center', paddingLeft: 13,
                      fontFamily: 'Inter,sans-serif', fontSize: 19, fontWeight: 400,
                      color: '#666b78', boxSizing: 'border-box',
                    }}>
                      +91
                    </div>
                    <input
                      id="cust-mobile"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value.replace(/[^\d\s+\-]/g, ''))}
                      placeholder="98765 43210"
                      inputMode="tel"
                      autoComplete="tel-national"
                      style={{ ...inp, width: 'auto', flex: 1 }}
                      onFocus={onFocus}
                      onBlur={onBlur}
                    />
                  </div>
                  {errors.mobile ? (
                    <p style={{ fontSize: 13, color: '#dc2626', margin: 0 }}>{errors.mobile}</p>
                  ) : (
                    <p style={{
                      fontFamily: 'Inter,sans-serif', fontSize: 15, fontWeight: 400,
                      lineHeight: '20px', color: '#666b78', margin: 0,
                    }}>
                      Used only to identify your session on this prototype.
                    </p>
                  )}
                </div>

                {/* Trolley identifier */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <label
                    htmlFor="trolley-id"
                    style={{
                      fontFamily: 'Inter,sans-serif', fontSize: 16, fontWeight: 500,
                      color: '#454a55', lineHeight: '22px',
                    }}
                  >
                    Trolley identifier{' '}
                    <span style={{ fontWeight: 400, color: '#888' }}>(optional)</span>
                  </label>
                  <input
                    id="trolley-id"
                    value={trolleyId}
                    onChange={(e) => setTrolleyId(e.target.value.toUpperCase())}
                    placeholder="A - 102"
                    style={{ ...inp, letterSpacing: '0.06em' }}
                    onFocus={onFocus}
                    onBlur={onBlur}
                  />
                </div>

                {/* Start Shopping button — Figma: bg #03795b, h=56, r=23, bold 20px */}
                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    height: 56, width: '100%',
                    backgroundColor: '#03795b',
                    borderRadius: 23,
                    border: 'none',
                    cursor: submitting ? 'not-allowed' : 'pointer',
                    fontFamily: 'Inter,sans-serif', fontSize: 20, fontWeight: 700,
                    color: 'white',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                    opacity: submitting ? 0.7 : 1,
                    transition: 'background-color 150ms, opacity 150ms',
                    marginTop: 4,
                  }}
                  onMouseEnter={(e) => {
                    if (!submitting)
                      (e.currentTarget as HTMLButtonElement).style.backgroundColor = '#026347';
                  }}
                  onMouseLeave={(e) => {
                    if (!submitting)
                      (e.currentTarget as HTMLButtonElement).style.backgroundColor = '#03795b';
                  }}
                >
                  {submitting ? (
                    <>
                      <Loader2 style={{ width: 18, height: 18, animation: 'spin 1s linear infinite' }} />
                      Starting session…
                    </>
                  ) : (
                    'Start Shopping'
                  )}
                </button>
              </form>

              {/* Disclaimer — Figma: fontSize=15, color=#606573, centred */}
              <p style={{
                fontFamily: 'Inter,sans-serif', fontSize: 15, fontWeight: 400,
                lineHeight: '22px', color: '#606573', textAlign: 'center', margin: 0,
              }}>
                Prototype identification only — this is not verified phone
                authentication. Sessions are device-activated.
              </p>
            </div>
          </motion.div>
        </div>
      </div>
    </>
  );
}
