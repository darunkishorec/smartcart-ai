import { Map } from 'lucide-react';
import { PagePlaceholder } from '../components/PagePlaceholder';

export function MapPage() {
  return (
    <PagePlaceholder
      icon={Map}
      title="3D Store Navigation"
      description="Search for any product and get a guided route to its shelf on an interactive 3D map of the store. The map and editor share one layout model."
    />
  );
}
