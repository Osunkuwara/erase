import { getDef } from "./components.ts";
import { createBlueprint, withComponents } from "./blueprint.ts";
import type { Blueprint, BuildingCategory, FamilyId, MaterialId, PlacedComponent } from "./types.ts";

/**
 * Terraced City — first construction collection (art direction / expansion layer).
 * Authored procedurally from the component library so every piece obeys the
 * same grammar the player's editor does. All kits validate with zero errors
 * in civilisation mode (see __tests__).
 */

type Opt = { m?: MaterialId; size?: [number, number, number]; rot?: number };
type Spec = [defId: string, x: number, y: number, z: number, opt?: Opt];

const STAMP = "2026-12-03T00:00:00.000Z";

function kit(id: string, name: string, family: FamilyId, category: BuildingCategory, specs: Spec[]): Blueprint {
  const comps: PlacedComponent[] = specs.map(([defId, x, y, z, o], i) => {
    const def = getDef(defId);
    if (!def) throw new Error(`kit ${id}: unknown component ${defId}`);
    const c: PlacedComponent = {
      id: `c${i + 1}`, defId, material: o?.m ?? def.defaultMaterial,
      position: { x, y, z }, rotationY: o?.rot ?? 0, dependsOn: [],
    };
    if (o?.size) c.size = { w: o.size[0], h: o.size[1], d: o.size[2] };
    return c;
  });
  const bp = createBlueprint({ id, authorId: "system", name, family, category, now: STAMP });
  return withComponents(bp, comps, "Initial kit", STAMP);
}

// ───────────────────────── 1. African stone residential ─────────────────────────
function africanCompound(): Blueprint {
  const s: Spec[] = [["stone-platform", 0, 0, 0, { m: "granite", size: [12, 0.4, 12] }]];
  const R = 4.6;
  for (let a = 0; a < 360; a += 30) {
    const r = (a * Math.PI) / 180;
    s.push(["curved-dry-stone-wall", R * Math.sin(r), 0.4, R * Math.cos(r), { m: "granite", rot: a }]);
  }
  // Monumental entrance set into the segment at 180°.
  s.push(["gate-monumental", 0, 0.4, -R, { m: "granite", rot: 180, size: [1.8, 2.8, 0.8] }]);
  s.push(["carved-lintel", 0, 3.2, -R, { m: "granite", rot: 180 }]);
  // Pattern bands on the flanking segments.
  s.push(["geometric-frieze", R, 2.5, 0, { m: "granite", rot: 90, size: [2.2, 0.35, 0.1] }]);
  s.push(["geometric-frieze", -R, 2.5, 0, { m: "granite", rot: 270, size: [2.2, 0.35, 0.1] }]);
  // Dwelling pavilion: plinth, four pillars, two beams, timber roof.
  s.push(["raised-plinth", 0, 0.4, 0, { m: "granite", size: [4, 0.6, 4] }]);
  for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) s.push(["pillar-stone", x, 1, z, { m: "granite" }]);
  s.push(["beam-timber", 0, 3.6, -1.5, { m: "hardwood" }]);
  s.push(["beam-timber", 0, 3.6, 1.5, { m: "hardwood" }]);
  s.push(["roof-timber", 0, 3.9, 0, { m: "hardwood", size: [4.6, 0.3, 4.6] }]);
  return kit("terraced-city-african-compound", "Stone Compound Dwelling", "african-monumental-stone", "residence", s);
}

// ───────────────────────── 2. Swahili courtyard house ─────────────────────────
function swahiliHouse(): Blueprint {
  const s: Spec[] = [["stone-platform", 0, 0, 0, { m: "coral-stone", size: [14, 0.4, 10] }]];
  for (const x of [-4.5, -1.5, 1.5, 4.5]) {
    s.push(["coral-masonry-wall", x, 0.4, -4, { m: "coral-stone" }]);
    s.push(["coral-masonry-wall", x, 0.4, 4, { m: "coral-stone" }]);
  }
  for (const x of [-6, 6]) for (const z of [-2, 2]) {
    s.push(["plastered-wall", x, 0.4, z, { m: "lime-plaster", rot: 90, size: [4, 3, 0.4] }]);
  }
  s.push(["door-carved-swahili", 1.5, 0.4, 4, { m: "hardwood" }]);
  s.push(["carved-lintel", 1.5, 2.8, 4, { m: "hardwood", size: [1.8, 0.3, 0.4] }]);
  s.push(["window-shuttered", -4.5, 1.4, 4, { m: "mangrove-timber" }]);
  s.push(["geometric-frieze", -1.5, 2.6, -4, { m: "lime-plaster", size: [2.8, 0.35, 0.1] }]);
  // Veranda along the north range.
  for (const x of [-4.5, -1.5, 1.5, 4.5]) s.push(["timber-post", x, 0.4, -1.8, { m: "mangrove-timber" }]);
  s.push(["roof-timber", 0, 3.4, -2.8, { m: "mangrove-timber", size: [12.5, 0.3, 2.6] }]);
  // Inward-facing courtyard.
  s.push(["courtyard-paving", 0, 0.4, 1.5, { m: "coral-stone", size: [10, 0.1, 4.5] }]);
  s.push(["fountain", 0, 0.5, 1.5, { m: "coral-stone" }]);
  s.push(["garden-bed", -3.5, 0.4, 2, { m: "coral-stone", size: [2, 0.3, 2] }]);
  return kit("terraced-city-swahili-house", "Courtyard House", "swahili-coastal", "courtyard-house", s);
}

// ───────────────────────── 3. Renaissance-inspired civic building ─────────────────────────
function civicHall(): Blueprint {
  const s: Spec[] = [["stepped-foundation", 0, 0, 1, { m: "limestone", size: [22, 0.8, 14] }]];
  for (const x of [-6, 0, 6]) {
    s.push(["block-wall", x, 0.8, 6, { m: "limestone", size: [6, 5.2, 0.7] }]);
    s.push(["block-wall", x, 0.8, -5.5, { m: "limestone", size: [6, 5.2, 0.7] }]);
  }
  for (const x of [-9, 9]) {
    s.push(["block-wall", x, 0.8, 0.25, { m: "limestone", rot: 90, size: [11.5, 5.2, 0.7] }]);
    s.push(["cornice", x, 6, 0.25, { m: "limestone", rot: 90, size: [11.5, 0.3, 0.5] }]);
  }
  s.push(["gate-monumental", 0, 0.8, 6, { m: "limestone", size: [2.6, 3.4, 0.8] }]);
  for (const x of [-7.2, -4.8, 4.8, 7.2]) s.push(["window-arched", x, 2.2, 6, { m: "limestone" }]);
  for (const x of [-7.5, -2.5, 2.5, 7.5]) s.push(["pilaster", x, 0.8, -5.025, { m: "limestone" }]);
  // Six-column portico in the classical order: base, shaft, capital.
  for (const x of [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5]) {
    s.push(["column-base", x, 0.8, 7.2, { m: "limestone" }]);
    s.push(["column-shaft", x, 1.2, 7.2, { m: "limestone" }]);
    s.push(["column-capital", x, 5.6, 7.2, { m: "limestone" }]);
  }
  s.push(["entablature", 0, 6, 7.2, { m: "limestone", size: [18, 0.6, 0.8] }]);
  s.push(["pediment", 0, 6.6, 7.2, { m: "limestone" }]);
  s.push(["roof-flat", 0, 6, 0.25, { m: "limestone", size: [18, 0.4, 11.5] }]);
  s.push(["dome-drum", 0, 6.4, 0.25, { m: "limestone" }]);
  s.push(["dome-masonry", 0, 8, 0.25, { m: "copper" }]);
  return kit("terraced-city-civic-hall", "Civic Hall", "renaissance-classical", "civic", s);
}

// ───────────────────────── 4. Monumental public structure ─────────────────────────
function stairCourt(): Blueprint {
  const s: Spec[] = [
    ["terrace-course", 0, 0, -8, { m: "limestone", size: [26, 3, 8] }],
    ["plaza-paving", 0, 0, 4, { m: "limestone", size: [26, 0.2, 16] }],
    ["grand-staircase", 0, 0, -1, { m: "limestone", size: [8, 3, 6] }],
  ];
  for (const x of [-8.7, 0, 8.7]) {
    s.push(["block-wall", x, 3, -6.5, { m: "limestone", size: [8.6, 6, 0.9] }]);
    s.push(["cornice", x, 9, -6.5, { m: "limestone", size: [8.6, 0.3, 0.5] }]);
  }
  s.push(["gate-monumental", 0, 3, -6.5, { m: "limestone", size: [3.6, 4.8, 0.8] }]);
  s.push(["pediment", 0, 9, -6.5, { m: "limestone", size: [6, 1.6, 0.8] }]);
  for (const x of [-8.7, -4, 4, 8.7]) s.push(["pilaster", x, 3, -5.925, { m: "limestone" }]);
  s.push(["fountain", 0, 0.2, 6, { m: "limestone" }]);
  for (const [x, z] of [[-6, 5], [6, 5], [-6, 9], [6, 9]]) s.push(["garden-bed", x, 0.2, z, { m: "sandstone", size: [4, 0.4, 4] }]);
  for (const x of [-3, 3]) s.push(["water-channel", x, 0.2, 6, { m: "limestone", rot: 90, size: [6, 0.3, 0.5] }]);
  for (const x of [-13.4, 13.4]) s.push(["retaining-wall", x, 0, -8, { m: "granite", rot: 90, size: [8, 3, 0.8] }]);
  return kit("terraced-city-stair-court", "Terrace Stair Court", "baroque-monumental", "monumental", s);
}

// ───────────────────────── 5. Street and courtyard kit ─────────────────────────
function streetKit(): Blueprint {
  const s: Spec[] = [];
  for (const z of [-6, 0, 6]) {
    s.push(["street-paving", 0, 0, z, { m: "granite" }]);
    for (const x of [-2, 2]) s.push(["water-channel", x, 0, z, { m: "sandstone", rot: 90, size: [6, 0.3, 0.5] }]);
  }
  s.push(["stairway-stone", 0, 0, 12, { m: "sandstone" }]);
  s.push(["stone-platform", 10, 0, 0, { m: "limestone", size: [10, 0.4, 10] }]);
  s.push(["courtyard-paving", 10, 0.4, 0, { m: "limestone", size: [10, 0.1, 10] }]);
  s.push(["fountain", 10, 0.5, 1.5, { m: "limestone" }]);
  s.push(["retaining-wall", 10, 0.4, -5.5, { m: "limestone", size: [10, 2, 0.8] }]);
  for (const x of [7, 13]) s.push(["garden-bed", x, 0.4, 3, { m: "limestone" }]);
  // Two-bay arcade: three columns carrying two free arches.
  for (const x of [6.5, 9.5, 12.5]) {
    s.push(["column-base", x, 0.4, -4, { m: "limestone" }]);
    s.push(["column-shaft", x, 0.8, -4, { m: "limestone", size: [0.7, 3, 0.7] }]);
    s.push(["column-capital", x, 3.8, -4, { m: "limestone" }]);
  }
  for (const x of [8, 11]) s.push(["free-arch", x, 4.2, -4, { m: "limestone" }]);
  return kit("terraced-city-street-kit", "Street & Courtyard Kit", "renaissance-classical", "urban-kit", s);
}

export function buildTerracedCityKits(): Blueprint[] {
  return [africanCompound(), swahiliHouse(), civicHall(), stairCourt(), streetKit()];
}
