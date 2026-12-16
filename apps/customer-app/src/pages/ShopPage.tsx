import { LayoutGrid } from 'lucide-react';
import { PagePlaceholder } from '../components/PagePlaceholder';

export function ShopPage() {
  return (
    <PagePlaceholder
      icon={LayoutGrid}
      title="Product Catalog"
      description="Browse products by category, search the full catalog and view details, prices and nutrition. The catalog connects to the backend in the next phase."
    />
  );
}
