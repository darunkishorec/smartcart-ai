import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Skeleton } from '@smartcart/ui';
import { AppShell } from './components/layout/AppShell';

const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const ProductsPage = lazy(() =>
  import('./pages/ProductsPage').then((m) => ({ default: m.ProductsPage })),
);
const CategoriesPage = lazy(() =>
  import('./pages/CategoriesPage').then((m) => ({ default: m.CategoriesPage })),
);
const InventoryPage = lazy(() =>
  import('./pages/InventoryPage').then((m) => ({ default: m.InventoryPage })),
);
const OrdersPage = lazy(() =>
  import('./pages/OrdersPage').then((m) => ({ default: m.OrdersPage })),
);
const CustomersPage = lazy(() =>
  import('./pages/CustomersPage').then((m) => ({ default: m.CustomersPage })),
);
const TrolleysPage = lazy(() =>
  import('./pages/TrolleysPage').then((m) => ({ default: m.TrolleysPage })),
);
const TrolleyDetailPage = lazy(() =>
  import('./pages/TrolleyDetailPage').then((m) => ({ default: m.TrolleyDetailPage })),
);
const UpdatesPage = lazy(() =>
  import('./pages/UpdatesPage').then((m) => ({ default: m.UpdatesPage })),
);
const LayoutsPage = lazy(() =>
  import('./pages/LayoutsPage').then((m) => ({ default: m.LayoutsPage })),
);
const VerifyPage = lazy(() =>
  import('./pages/VerifyPage').then((m) => ({ default: m.VerifyPage })),
);
const InsightsPage = lazy(() =>
  import('./pages/InsightsPage').then((m) => ({ default: m.InsightsPage })),
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);

function PageFallback() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-80 max-w-full" />
      <div className="grid gap-4 pt-4 sm:grid-cols-2 xl:grid-cols-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}

function lazyRoute(element: React.ReactNode) {
  return <Suspense fallback={<PageFallback />}>{element}</Suspense>;
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={lazyRoute(<DashboardPage />)} />
            <Route path="products" element={lazyRoute(<ProductsPage />)} />
            <Route path="categories" element={lazyRoute(<CategoriesPage />)} />
            <Route path="inventory" element={lazyRoute(<InventoryPage />)} />
            <Route path="orders" element={lazyRoute(<OrdersPage />)} />
            <Route path="customers" element={lazyRoute(<CustomersPage />)} />
            <Route path="trolleys" element={lazyRoute(<TrolleysPage />)} />
            <Route path="trolleys/:id" element={lazyRoute(<TrolleyDetailPage />)} />
            <Route path="updates" element={lazyRoute(<UpdatesPage />)} />
            <Route path="layouts" element={lazyRoute(<LayoutsPage />)} />
            <Route path="verify" element={lazyRoute(<VerifyPage />)} />
            <Route path="insights" element={lazyRoute(<InsightsPage />)} />
            <Route path="settings" element={lazyRoute(<SettingsPage />)} />
            <Route path="*" element={lazyRoute(<DashboardPage />)} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
