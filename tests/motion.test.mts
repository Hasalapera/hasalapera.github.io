import assert from "node:assert/strict";
import { test } from "node:test";
import { motionPolicy } from "../lib/content/motion.ts";

const all = {
  enabled: true, durationMs: 325.5, heroTransition: true, scrollReveal: true, hoverEffects: true,
};

test("reduced motion, disabled animations and zero duration each suppress every effect", () => {
  const off = { enabled: false, durationMs: 0, heroTransition: false, scrollReveal: false, hoverEffects: false };
  assert.deepEqual(motionPolicy(all, true), off);
  assert.deepEqual(motionPolicy({ ...all, enabled: false }, false), off);
  assert.deepEqual(motionPolicy({ ...all, durationMs: 0 }, false), off);
});

test("feature switches are independent and preserve the configured duration", () => {
  for (const heroTransition of [true, false]) {
    for (const scrollReveal of [true, false]) {
      for (const hoverEffects of [true, false]) {
        const settings = Object.freeze({ ...all, heroTransition, scrollReveal, hoverEffects });
        assert.deepEqual(motionPolicy(settings, false), settings);
      }
    }
  }
});
