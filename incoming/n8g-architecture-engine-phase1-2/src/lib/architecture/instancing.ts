import { getDef } from "./components.ts";
import { sizeOf } from "./geometry.ts";
import type { MaterialId, PlacedComponent, ShapeHint } from "./types.ts";

export interface InstanceGroup {
  key: string;
  defId: string;
  material: MaterialId;
  shape: ShapeHint;
  count: number;
  /** Flat array, 7 numbers per instance: x, centreY, z, rotationRadians, scaleX, scaleY, scaleZ (relative to def size). */
  data: number[];
}

/**
 * Group components by (definition, material) so the renderer can draw each
 * group with ONE InstancedMesh: one geometry, one material, one draw call.
 */
export function groupForInstancing(comps: readonly PlacedComponent[]): InstanceGroup[] {
  const groups = new Map<string, InstanceGroup>();
  for (const c of comps) {
    const def = getDef(c.defId);
    if (!def) continue;
    const key = `${c.defId}|${c.material}`;
    let g = groups.get(key);
    if (!g) { g = { key, defId: c.defId, material: c.material, shape: def.shape, count: 0, data: [] }; groups.set(key, g); }
    const s = sizeOf(c, def);
    g.data.push(c.position.x, c.position.y + s.h / 2, c.position.z, (c.rotationY * Math.PI) / 180, s.w / def.size.w, s.h / def.size.h, s.d / def.size.d);
    g.count++;
  }
  return [...groups.values()];
}
