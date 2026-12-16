import { ScanLine } from 'lucide-react';
import { PagePlaceholder } from '../components/PagePlaceholder';
import { Button } from '@smartcart/ui';

export function ScanPage() {
  return (
    <PagePlaceholder
      icon={ScanLine}
      title="Scan Products"
      description="Point your trolley camera at a barcode or product to identify it instantly. AI recognition confirms uncertain matches before anything reaches your bill."
    >
      <Button variant="outline" disabled>
        Camera unavailable — demo mode
      </Button>
    </PagePlaceholder>
  );
}
