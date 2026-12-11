"use client";

import { GlassRing, type GlassRingEvents, type RingSpec } from "./glass-showcase/glass-ring";
import { PHOTO_BOTTLES } from "@/data/photo-bottles";

/**
 * Витрина в арке на главной — тот же стол, что на /vitrina (тот же порядок флаконов), в режиме hero.
 * Модуль грузится отдельно (import() из HomeHero): three.js и данные флаконов не утяжеляют первый экран.
 */
const FIRST = ["clive-christian-out-of-the-blue", "clive-christian-uncovered"];
const RING: RingSpec[] = [
  ...FIRST.flatMap((slug) => PHOTO_BOTTLES.filter((p) => p.slug === slug).map((photo) => ({ photo }))),
  ...PHOTO_BOTTLES.filter((p) => !FIRST.includes(p.slug)).map((photo) => ({ photo })),
];
export const RING_SLUGS = RING.map((s) => ("photo" in s ? s.photo.slug : s.slug));

export function mountHeroRing(host: HTMLElement, ev: GlassRingEvents, base: string, lite: boolean) {
  return new GlassRing(host, RING, ev, base, lite, true);
}
