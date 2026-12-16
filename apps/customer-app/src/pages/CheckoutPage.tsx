import { CreditCard } from 'lucide-react';
import { PagePlaceholder } from '../components/PagePlaceholder';

export function CheckoutPage() {
  return (
    <PagePlaceholder
      icon={CreditCard}
      title="Checkout"
      description="Review your items, pay digitally and receive a secure QR exit pass. Checkout activates once your cart has items — payment runs through a sandbox adapter in this prototype."
    />
  );
}
