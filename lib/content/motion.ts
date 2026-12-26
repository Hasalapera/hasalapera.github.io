import type { AnimationSettings } from "./types.ts";

export function motionPolicy(settings: AnimationSettings, reduced: boolean) {
  const enabled = settings.enabled && !reduced && settings.durationMs > 0;
  return {
    enabled,
    durationMs: enabled ? settings.durationMs : 0,
    heroTransition: enabled && settings.heroTransition,
    scrollReveal: enabled && settings.scrollReveal,
    hoverEffects: enabled && settings.hoverEffects,
  };
}
