import { useSourceReviews } from '../../hooks/useSourceReviews';
import { directory } from './model';

export function useReviews() {
  return useSourceReviews('/api/building-certificates', directory);
}
