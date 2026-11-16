import { useAppUITheme } from '@/src/ui/ThemeProvider';
import type { AppTheme } from '@/src/ui/types';

/**
 * The resolved application theme for business pages.
 *
 * Reads from the mounted UI runtime, so a page and the controls it renders can
 * never disagree about the appearance. The pre-refactor version recomputed the
 * family, appearance and backdrop independently per caller; that is now done
 * once in `useUIRuntimeValue` and published through the provider.
 */
export const useAppTheme = (): AppTheme => useAppUITheme();
