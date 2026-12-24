import type { ReactElement } from 'react';
import { EmptyState } from './ui';

/**
 * Placeholder for API-backed lists: a skeleton shaped like the content while
 * loading, an error with Retry when the request failed, otherwise the given empty state.
 */
export function RemoteState({ loading, error, onRetry, empty, skeleton }: {
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  empty: ReactElement;
  skeleton: ReactElement;
}) {
  if (loading) return skeleton;
  if (error) {
    return <EmptyState icon="cloud-off-outline" title="Couldn’t load" message={error} actionLabel="Retry" onAction={onRetry} />;
  }
  return empty;
}
