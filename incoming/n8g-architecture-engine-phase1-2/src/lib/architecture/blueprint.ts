import { getDef } from "./components.ts";
import { boxOf } from "./geometry.ts";
import { resolveDependencies } from "./validate.ts";
import {
  BLUEPRINT_SCHEMA_VERSION, FAMILY_IDS,
  type Blueprint, type BuildingCategory, type Dimensions, type FamilyId, type PlacedComponent, type Vec3,
} from "./types.ts";

const MAX_REVISIONS = 100;

export function newId(prefix: string): string {
  const g = globalThis.crypto as Crypto | undefined;
  const rnd = g?.randomUUID ? g.randomUUID().slice(0, 12) : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${rnd}`;
}

export interface NewBlueprintInput {
  id?: string;
  authorId: string;
  name: string;
  family: FamilyId;
  category: BuildingCategory;
  now?: string;
}

export function createBlueprint(input: NewBlueprintInput): Blueprint {
  const now = input.now ?? new Date().toISOString();
  return {
    schemaVersion: BLUEPRINT_SCHEMA_VERSION,
    id: input.id ?? newId("bp"),
    authorId: input.authorId,
    name: input.name,
    family: input.family,
    category: input.category,
    components: [],
    dimensions: { w: 0, h: 0, d: 0 },
    createdAt: now,
    updatedAt: now,
    revisions: [],
    contentLayer: "expansion",
  };
}

export function recomputeDimensions(components: readonly PlacedComponent[]): Dimensions {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const c of components) {
    const def = getDef(c.defId);
    if (!def) continue;
    const b = boxOf(c, def);
    minX = Math.min(minX, b.minX); maxX = Math.max(maxX, b.maxX);
    minY = Math.min(minY, b.minY); maxY = Math.max(maxY, b.maxY);
    minZ = Math.min(minZ, b.minZ); maxZ = Math.max(maxZ, b.maxZ);
  }
  if (!isFinite(minX)) return { w: 0, h: 0, d: 0 };
  const r = (n: number) => Math.round(n * 100) / 100;
  return { w: r(maxX - minX), h: r(maxY - minY), d: r(maxZ - minZ) };
}

/** Replace components, re-derive dependencies/dimensions and append a revision. Pure. */
export function withComponents(bp: Blueprint, components: PlacedComponent[], summary: string, now = new Date().toISOString()): Blueprint {
  const resolved = resolveDependencies(components);
  const rev = (bp.revisions.at(-1)?.rev ?? 0) + 1;
  const revisions = [...bp.revisions, { rev, at: now, authorId: bp.authorId, summary, componentCount: resolved.length }].slice(-MAX_REVISIONS);
  return { ...bp, components: resolved, dimensions: recomputeDimensions(resolved), updatedAt: now, revisions };
}

export function serializeBlueprint(bp: Blueprint): string {
  return JSON.stringify(bp);
}

export type ParseResult = { ok: true; blueprint: Blueprint } | { ok: false; error: string };

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isVec = (v: unknown): v is Vec3 => !!v && typeof v === "object" && isNum((v as Vec3).x) && isNum((v as Vec3).y) && isNum((v as Vec3).z);

/** Parse + migrate + structurally verify. Never throws. Unknown component ids are kept (validation reports them). */
export function parseBlueprint(json: string): ParseResult {
  let raw: unknown;
  try { raw = JSON.parse(json); } catch { return { ok: false, error: "Not valid JSON." }; }
  if (!raw || typeof raw !== "object") return { ok: false, error: "Blueprint must be an object." };
  const o = raw as Record<string, unknown>;
  if (!isNum(o.schemaVersion)) return { ok: false, error: "Missing schemaVersion." };
  if (o.schemaVersion > BLUEPRINT_SCHEMA_VERSION) return { ok: false, error: `Blueprint schema v${o.schemaVersion} is newer than this app supports (v${BLUEPRINT_SCHEMA_VERSION}).` };
  // Future migrations: if (o.schemaVersion < 2) o = migrate1to2(o)
  if (typeof o.id !== "string" || typeof o.authorId !== "string" || typeof o.name !== "string") return { ok: false, error: "Missing id, authorId or name." };
  if (!FAMILY_IDS.includes(o.family as FamilyId)) return { ok: false, error: "Unknown architectural family." };
  if (!Array.isArray(o.components)) return { ok: false, error: "components must be an array." };
  for (const c of o.components as unknown[]) {
    const k = c as Partial<PlacedComponent>;
    if (!k || typeof k.id !== "string" || typeof k.defId !== "string" || typeof k.material !== "string" || !isVec(k.position) || !isNum(k.rotationY) || !Array.isArray(k.dependsOn)) {
      return { ok: false, error: "A component is malformed." };
    }
  }
  const comps = o.components as PlacedComponent[];
  const bp: Blueprint = {
    schemaVersion: BLUEPRINT_SCHEMA_VERSION,
    id: o.id, authorId: o.authorId, name: o.name,
    family: o.family as FamilyId,
    category: (o.category as BuildingCategory) ?? "urban-kit",
    components: comps,
    dimensions: recomputeDimensions(comps),
    createdAt: typeof o.createdAt === "string" ? o.createdAt : new Date(0).toISOString(),
    updatedAt: typeof o.updatedAt === "string" ? o.updatedAt : new Date(0).toISOString(),
    revisions: Array.isArray(o.revisions) ? (o.revisions as Blueprint["revisions"]) : [],
    contentLayer: "expansion",
  };
  return { ok: true, blueprint: bp };
}

/** Stamp a blueprint into the world: translate + rotate about Y, with fresh ids. */
export function instantiateBlueprint(bp: Blueprint, origin: Vec3, rotationY = 0, idPrefix = "i"): PlacedComponent[] {
  const r = (rotationY * Math.PI) / 180, cos = Math.cos(r), sin = Math.sin(r);
  const map = new Map<string, string>();
  bp.components.forEach((c, i) => map.set(c.id, `${idPrefix}${i + 1}`));
  const round = (n: number) => Math.round(n * 1e6) / 1e6;
  return bp.components.map((c) => ({
    ...c,
    id: map.get(c.id)!,
    position: {
      x: round(origin.x + c.position.x * cos + c.position.z * sin),
      y: round(origin.y + c.position.y),
      z: round(origin.z - c.position.x * sin + c.position.z * cos),
    },
    rotationY: (((c.rotationY + rotationY) % 360) + 360) % 360,
    dependsOn: c.dependsOn.map((d) => map.get(d)).filter((d): d is string => !!d),
  }));
}
