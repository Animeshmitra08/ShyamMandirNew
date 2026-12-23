import type { ReactElement } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { colors } from '../theme';
import { EmptyState } from './ui';

/**
 * Placeholder for API-backed lists: a spinner while loading, an error with
 * Retry when the request failed, otherwise the given empty state.
 */
export function RemoteState({ loading, error, onRetry, empty }: { loading: boolean; error: string | null; onRetry: () => void; empty: ReactElement }) {
  if (loading) {
    return (
      <View style={{ paddingVertical: 60, alignItems: 'center' }}>
        <ActivityIndicator size="large" color={colors.saffron} />
      </View>
    );
  }
  if (error) {
    return <EmptyState icon="cloud-off-outline" title="Couldn’t load" message={error} actionLabel="Retry" onAction={onRetry} />;
  }
  return empty;
}
