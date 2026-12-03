import type { ComponentDef, Dimensions, PlacedComponent } from "./types.ts";

/** Vertical/plan tolerance (m) for "touching" tests. */
export const EPS = 0.06;

export interface Box { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number }

export const sizeOf = (c: PlacedComponent, def: ComponentDef): Dimensions => c.size ?? def.size;

const clean = (n: number) => (Math.abs(n) < 1e-9 ? 0 : n);

/** Axis-aligned bounds of the (possibly rotated) component. */
export function boxOf(c: PlacedComponent, def: ComponentDef): Box {
  const s = sizeOf(c, def);
  const r = (c.rotationY * Math.PI) / 180;
  const cos = Math.abs(clean(Math.cos(r)));
  const sin = Math.abs(clean(Math.sin(r)));
  const hx = (cos * s.w + sin * s.d) / 2;
  const hz = (sin * s.w + cos * s.d) / 2;
  return {
    minX: c.position.x - hx, maxX: c.position.x + hx,
    minY: c.position.y, maxY: c.position.y + s.h,
    minZ: c.position.z - hz, maxZ: c.position.z + hz,
  };
}

export const topOf = (c: PlacedComponent, def: ComponentDef) => c.position.y + sizeOf(c, def).h;

export function planOverlap(a: Box, b: Box, min = 0.05): boolean {
  return Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) > min &&
         Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ) > min;
}

export function boxesTouch(a: Box, b: Box, pad: number): boolean {
  return a.minX - pad <= b.maxX && a.maxX + pad >= b.minX &&
         a.minY - pad <= b.maxY && a.maxY + pad >= b.minY &&
         a.minZ - pad <= b.maxZ && a.maxZ + pad >= b.minZ;
}

export const pointInPlan = (b: Box, x: number, z: number, pad = EPS) =>
  x >= b.minX - pad && x <= b.maxX + pad && z >= b.minZ - pad && z <= b.maxZ + pad;

export const snap = (v: number, step: number) => (step > 0 ? Math.round(v / step) * step : v);
export const snapAngle = (deg: number, step: number) => ((snap(deg, step) % 360) + 360) % 360;
