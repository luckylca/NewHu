/**
 * Application motion presets.
 *
 * Spring configurations for business-owned animation — the storage page
 * sections, the onboarding entrance, a drawer. These are plain spring specs
 * (`damping`, `stiffness`); they are not a wrapper over either component
 * library's motion system, and both libraries animate their own components
 * with their own tables.
 *
 * The `folmeSpring` form mirrors the miuix reference: `stiffness` is derived
 * from a response time so the feel matches the platform controls next to it.
 */

/** Miuix `folmeSpring(damping, response)`: stiffness = (2π / response)². */
function folmeSpringByResponse(damping: number, response: number) {
    const stiffness = (2 * Math.PI) / response;
    return { damping, stiffness: stiffness * stiffness, mass: 1 };
}

export const appMotion = {
    /** Storage page sections and donut settle. folmeSpring(0.9, 0.38). */
    storageEnter: folmeSpringByResponse(0.9, 0.38),
    /** Storage management controls. folmeSpring(0.88, 0.3). */
    storageManage: folmeSpringByResponse(0.88, 0.3),
    /** Onboarding content entrance — short and critically damped. */
    onboardingEnter: folmeSpringByResponse(0.92, 0.36),
} as const;
