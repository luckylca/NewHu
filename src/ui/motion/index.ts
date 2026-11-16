/**
 * Motion entry for the application layer.
 *
 * The reduced-motion preference and the spring presets used by business
 * animations live with the application: they combine an in-app setting with a
 * platform query, and the presets are plain spring configurations rather than
 * a library's internal motion system. Each component library owns its motion
 * presets for its own components.
 */
import { appMotion } from './appMotion';

export { useReducedMotionPreference } from '@/src/hooks/useReducedMotionPreference';

/**
 * Business animation presets, by their historical names.
 *
 * These are spring specs for application-owned animation, not wrappers over a
 * library's motion system, so the names survive the refactor.
 */
export const storageEnter = appMotion.storageEnter;
export const storageManage = appMotion.storageManage;
export const onboardingEnter = appMotion.onboardingEnter;
export { appMotion };
