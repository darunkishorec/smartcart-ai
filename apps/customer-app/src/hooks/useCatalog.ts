import { useQuery } from '@tanstack/react-query';
import { catalogService } from '../services/catalog.service';

export function useProducts() {
  return useQuery({
    queryKey: ['products'],
    queryFn: () => catalogService.listProducts(),
    staleTime: 60_000,
  });
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: () => catalogService.listCategories(),
    staleTime: 60_000,
  });
}
