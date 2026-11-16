import type { ComponentProps } from 'react';
import type { MaterialCommunityIcons } from '@expo/vector-icons';

/**
 * Primitive entry for the application layer.
 *
 * The shared widgets business code composes with. Each resolves through the
 * active adapter, so a page using `Text` gets HyperOS or glass typography
 * without knowing which library is mounted.
 */
export { Divider, Icon, Pressable, Text } from '../components';
export { PressableScale, PressIndication } from '../widgets';
export type {
    AppDividerProps,
    AppIconProps,
    AppPressableProps,
    AppPressableScaleProps,
    AppPressIndicationProps,
    AppTextProps,
} from '../types';

/**
 * Icon glyph names.
 *
 * Both libraries render Material Community glyphs, so page code can annotate a
 * glyph variable without importing either library's own type. Declared from
 * the glyph component the adapter renders, which is the same set at runtime.
 */
export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
