import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { Skeleton } from '@smartcart/ui';
import { AppShell } from './components/layout/AppShell';

// Route-level code splitting: keeps the initial bundle lean and lets
// heavy modules (e.g. Three.js map in Phase 04) load on demand.
const HomePage = lazy(() =>
  import('./pages/HomePage').then((m) => ({ default: m.HomePage })),
);
const ShopPage = lazy(() =>
  import('./pages/ShopPage').then((m) => ({ default: m.ShopPage })),
);
const ScanPage = lazy(() =>
  import('./pages/ScanPage').then((m) => ({ default: m.ScanPage })),
);
const MapPage = lazy(() =>
  import('./pages/MapPage').then((m) => ({ default: m.MapPage })),
);
const CheckoutPage = lazy(() =>
  import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })),
);
const ProductPage = lazy(() =>
  import('./pages/ProductPage').then((m) => ({ default: m.ProductPage })),
);
const NavigatePage = lazy(() =>
  import('./pages/NavigatePage').then((m) => ({ default: m.NavigatePage })),
);

function PageFallback() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-4 w-96 max-w-full" />
      <div className="grid gap-4 pt-6 sm:grid-cols-3">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
    </div>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route
              index
              element={
                <Suspense fallback={<PageFallback />}>
                  <HomePage />
                </Suspense>
              }
            />
            <Route
              path="shop"
              element={
                <Suspense fallback={<PageFallback />}>
                  <ShopPage />
                </Suspense>
              }
            />
            <Route
              path="scan"
              element={
                <Suspense fallback={<PageFallback />}>
                  <ScanPage />
                </Suspense>
              }
            />
            <Route
              path="map"
              element={
                <Suspense fallback={<PageFallback />}>
                  <MapPage />
                </Suspense>
              }
            />
            <Route
              path="checkout"
              element={
                <Suspense fallback={<PageFallback />}>
                  <CheckoutPage />
                </Suspense>
              }
            />
            <Route
              path="navigate"
              element={
                <Suspense fallback={<PageFallback />}>
                  <NavigatePage />
                </Suspense>
              }
            />
            <Route
              path="product/:id"
              element={
                <Suspense fallback={<PageFallback />}>
                  <ProductPage />
                </Suspense>
              }
            />
            <Route
              path="*"
              element={
                <Suspense fallback={<PageFallback />}>
                  <ShopPage />
                </Suspense>
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
      </MotionConfig>
    </QueryClientProvider>
  );
}
