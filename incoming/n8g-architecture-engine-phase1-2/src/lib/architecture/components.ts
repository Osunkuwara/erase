import type {
  ComponentCategory, ComponentDef, ComponentRules, FamilyId, MaterialId, ShapeHint,
} from "./types.ts";
import { FAMILY_IDS } from "./types.ts";

const AF: FamilyId = "african-monumental-stone";
const SW: FamilyId = "swahili-coastal";
const RH: FamilyId = "rock-hewn";
const RN: FamilyId = "renaissance-classical";
const BQ: FamilyId = "baroque-monumental";
const NO: FamilyId = "northern-vernacular";
const ALL: readonly FamilyId[] = FAMILY_IDS;

/** Wall kinds that can host openings. Retaining walls and fences cannot. */
export const HOSTING_WALL_KINDS = [
  "block-wall", "dry-stone-wall", "curved-dry-stone-wall", "brick-wall",
  "timber-frame-wall", "coral-masonry-wall", "plastered-wall", "rock-cut-wall",
] as const;
const HOST_NO_ROCK = HOSTING_WALL_KINDS.filter((k) => k !== "rock-cut-wall");

const GROUND: ComponentRules = { ground: true };
const ON_FOUNDATION: ComponentRules = {
  below: { categories: ["foundation"], min: 1, label: "a foundation" },
};
const ON_WALL_BASE: ComponentRules = {
  below: { categories: ["foundation", "wall"], kinds: ["retaining-wall"], min: 1, label: "a foundation or supporting wall" },
};
const ROOF_SUPPORT: ComponentRules = {
  below: { categories: ["wall", "support"], min: 2, label: "at least two walls, columns or beams" },
};
const ORNAMENT_ATTACH: ComponentRules = { attach: { categories: ["wall", "opening", "support"] } };

type Size = [number, number, number];
function def(
  id: string, name: string, category: ComponentCategory, kind: string,
  families: readonly FamilyId[], materials: readonly MaterialId[],
  size: Size, shape: ShapeHint, rules: ComponentRules, note?: string,
): ComponentDef {
  return {
    id, name, category, kind, families, materials,
    defaultMaterial: materials[0], size: { w: size[0], h: size[1], d: size[2] },
    shape, rules, note,
  };
}

const STONE: MaterialId[] = ["granite", "limestone", "sandstone"];

export const COMPONENT_LIBRARY: readonly ComponentDef[] = [
  // ───────── FOUNDATIONS ─────────
  def("stone-platform", "Stone platform", "foundation", "platform", [AF, SW, NO, RN, BQ], ["granite", "limestone", "coral-stone", "sandstone"], [8, 0.4, 8], "slab", GROUND),
  def("stepped-foundation", "Stepped foundation", "foundation", "stepped", [AF, RN, BQ], ["granite", "limestone", "sandstone"], [12, 0.8, 8], "stairs", GROUND),
  def("terrace-course", "Terrace course", "foundation", "terrace", [AF, SW, RN, BQ], ["granite", "sandstone", "limestone", "coral-stone"], [12, 1.5, 6], "slab", GROUND),
  def("raised-plinth", "Raised plinth", "foundation", "plinth", ALL, ["granite", "limestone", "sandstone", "coral-stone", "living-rock"], [3, 0.6, 3], "slab", GROUND),
  def("carved-platform", "Carved platform", "foundation", "carved-platform", [RH], ["living-rock", "sandstone"], [8, 0.5, 8], "carved", GROUND, "Left standing as the floor of a subtractive carving."),

  // ───────── WALLS ─────────
  def("block-wall", "Stone block wall", "wall", "block-wall", [AF, RN, BQ, NO], STONE, [3, 3, 0.7], "box", ON_WALL_BASE),
  def("dry-stone-wall", "Dry-stone wall", "wall", "dry-stone-wall", [AF], ["granite", "sandstone"], [3, 3, 0.8], "box", ON_WALL_BASE, "Mortarless coursed stone."),
  def("curved-dry-stone-wall", "Curved dry-stone wall", "wall", "curved-dry-stone-wall", [AF], ["granite", "sandstone"], [2.4, 3, 0.8], "curved", ON_WALL_BASE, "Chord segment; ring them at 15° steps."),
  def("brick-wall", "Brick wall", "wall", "brick-wall", [NO], ["fired-brick"], [3, 3.2, 0.5], "box", ON_WALL_BASE),
  def("timber-frame-wall", "Timber-frame wall", "wall", "timber-frame-wall", [NO, SW], ["hardwood", "mangrove-timber"], [3, 3, 0.35], "box", ON_WALL_BASE),
  def("coral-masonry-wall", "Coral-stone wall", "wall", "coral-masonry-wall", [SW], ["coral-stone"], [3, 3, 0.45], "box", ON_WALL_BASE),
  def("plastered-wall", "Plastered wall", "wall", "plastered-wall", [SW, RN, BQ, NO, AF], ["lime-plaster", "earth-plaster"], [3, 3, 0.4], "box", ON_WALL_BASE),
  def("rock-cut-wall", "Rock-cut wall", "wall", "rock-cut-wall", [RH], ["living-rock", "sandstone"], [4, 3.5, 1], "carved", { selfSupporting: true }),

  // ───────── OPENINGS ─────────
  def("door-timber", "Timber door", "opening", "door", [AF, NO, RN, BQ, RH], ["hardwood"], [1.1, 2.2, 0.3], "box", { host: { kinds: [...HOST_NO_ROCK] } }),
  def("door-carved-swahili", "Carved wooden door", "opening", "door", [SW], ["hardwood", "mangrove-timber"], [1.4, 2.4, 0.35], "carved", { host: { kinds: ["coral-masonry-wall", "plastered-wall"] } }),
  def("window-shuttered", "Shuttered window", "opening", "window", [SW, NO, AF], ["hardwood", "mangrove-timber"], [0.9, 1.1, 0.3], "box", { host: { kinds: [...HOST_NO_ROCK] } }),
  def("window-arched", "Arched window", "opening", "window", [RN, BQ, NO], ["limestone", "sandstone", "hardwood"], [1, 1.8, 0.35], "arch", { host: { kinds: ["block-wall", "plastered-wall", "brick-wall"] } }),
  def("arch-opening", "Arched opening", "opening", "arch", [RN, BQ, SW, NO], ["limestone", "sandstone", "coral-stone", "fired-brick"], [2, 2.8, 0.6], "arch", { host: { kinds: [...HOST_NO_ROCK] } }),
  def("gate-monumental", "Monumental gate", "opening", "gate", [AF, RN, BQ, RH], ["granite", "limestone", "sandstone", "bronze"], [2.6, 3.4, 0.8], "arch", { host: { kinds: [...HOSTING_WALL_KINDS] } }),
  def("rock-cut-entrance", "Rock-cut entrance", "opening", "entrance", [RH], ["living-rock"], [2.2, 3, 1], "carved", { host: { kinds: ["rock-cut-wall"] }, selfSupporting: true }),
  def("free-arch", "Free-standing arch", "opening", "free-arch", [RN, BQ, SW, AF], ["limestone", "sandstone", "coral-stone", "granite"], [3, 0.7, 0.6], "arch", {
    below: { categories: ["support"], kinds: ["column-capital", "pillar", "pilaster"], min: 2, label: "two compatible supports (capitals, pillars or pilasters)" },
  }),

  // ───────── SUPPORTS ─────────
  def("pillar-stone", "Stone pillar", "support", "pillar", [AF, RH, NO, SW], ["granite", "sandstone", "limestone", "coral-stone", "living-rock"], [0.7, 2.6, 0.7], "box", ON_FOUNDATION),
  def("column-base", "Column base", "support", "column-base", [RN, BQ], ["limestone", "sandstone", "granite"], [0.9, 0.4, 0.9], "cylinder", ON_FOUNDATION),
  def("column-shaft", "Column shaft", "support", "column-shaft", [RN, BQ], ["limestone", "sandstone", "granite"], [0.7, 4.4, 0.7], "cylinder", {
    below: { kinds: ["column-base"], min: 1, label: "a column base" },
  }),
  def("column-capital", "Column capital", "support", "column-capital", [RN, BQ], ["limestone", "sandstone", "bronze"], [0.95, 0.4, 0.95], "carved", {
    below: { kinds: ["column-shaft", "pillar"], min: 1, label: "a column shaft or pillar" },
  }),
  def("pilaster", "Pilaster", "support", "pilaster", [RN, BQ], ["limestone", "sandstone"], [0.6, 5.2, 0.25], "box", { ...ON_FOUNDATION, ...ORNAMENT_ATTACH }),
  def("beam-timber", "Timber beam", "support", "beam", [AF, SW, NO, RH], ["hardwood", "mangrove-timber"], [4, 0.3, 0.3], "box", {
    below: { categories: ["wall", "support"], min: 2, label: "two walls or pillars at its ends" },
  }),
  def("buttress", "Buttress", "support", "buttress", [NO, RN, BQ], ["granite", "limestone", "fired-brick"], [0.8, 3, 1.2], "box", { ...ON_FOUNDATION, ...ORNAMENT_ATTACH }),
  def("timber-post", "Timber post", "support", "post", [SW, AF, NO], ["mangrove-timber", "hardwood"], [0.25, 3, 0.25], "cylinder", ON_FOUNDATION),
  def("entablature", "Entablature", "support", "entablature", [RN, BQ], ["limestone", "sandstone", "granite"], [9, 0.6, 0.8], "box", {
    below: { kinds: ["column-capital"], min: 2, label: "at least two column capitals" },
  }),
  def("dome-drum", "Dome drum", "support", "dome-drum", [RN, BQ], ["limestone", "sandstone"], [6, 1.6, 6], "cylinder", {
    below: { categories: ["wall", "roof"], min: 1, label: "a wall or roof deck" },
  }),

  // ───────── ROOFS ─────────
  def("roof-flat", "Flat roof", "roof", "flat", [AF, SW, RN, BQ, NO], ["lime-plaster", "earth-plaster", "limestone"], [6, 0.4, 6], "slab", ROOF_SUPPORT),
  def("roof-timber", "Timber roof", "roof", "timber", [AF, SW, NO], ["hardwood", "mangrove-timber"], [6, 0.3, 6], "slab", ROOF_SUPPORT),
  def("roof-pitched-steep", "Steep pitched roof", "roof", "pitched", [NO], ["copper", "hardwood", "fired-brick"], [6, 3.2, 6], "gable", ROOF_SUPPORT),
  def("dome-masonry", "Masonry dome", "roof", "dome", [RN, BQ], ["limestone", "sandstone", "copper"], [6, 3, 6], "dome", {
    below: { kinds: ["dome-drum"], min: 1, label: "a dome drum" },
  }),
  def("vault-barrel", "Barrel vault", "roof", "vault", [NO, RN, BQ], ["limestone", "fired-brick", "granite"], [6, 2.4, 6], "vault", ROOF_SUPPORT),
  def("carved-vault", "Carved vault", "roof", "carved-vault", [RH], ["living-rock"], [6, 3, 6], "vault", { selfSupporting: true }),

  // ───────── ORNAMENT ─────────
  def("carved-lintel", "Carved lintel", "ornament", "lintel", [AF, SW, RH, RN, BQ], ["hardwood", "limestone", "granite", "sandstone", "living-rock"], [2, 0.3, 0.4], "carved", ORNAMENT_ATTACH),
  def("geometric-frieze", "Geometric frieze", "ornament", "frieze", [AF, SW, RH], ["granite", "sandstone", "lime-plaster", "living-rock"], [3, 0.35, 0.1], "carved", ORNAMENT_ATTACH, "Repeating pattern band; pattern is art direction, not a cultural attribution."),
  def("cornice", "Cornice", "ornament", "cornice", [RN, BQ, NO], ["limestone", "sandstone", "fired-brick"], [3, 0.3, 0.5], "box", ORNAMENT_ATTACH),
  def("relief-panel", "Relief panel", "ornament", "relief", ALL, ["limestone", "sandstone", "granite", "living-rock", "bronze"], [1.2, 1.2, 0.1], "carved", ORNAMENT_ATTACH),
  def("pediment", "Pediment", "ornament", "pediment", [RN, BQ], ["limestone", "sandstone"], [9, 1.6, 0.8], "gable", ORNAMENT_ATTACH),
  def("bronze-finial", "Metal finial", "ornament", "finial", ALL, ["bronze", "copper"], [0.3, 0.8, 0.3], "carved", ORNAMENT_ATTACH),
  def("stepped-gable", "Stepped gable", "ornament", "stepped-gable", [NO], ["fired-brick"], [3, 2.4, 0.5], "stairs", ORNAMENT_ATTACH),

  // ───────── URBAN ELEMENTS ─────────
  def("street-paving", "Street paving", "urban", "street-paving", ALL, ["granite", "sandstone", "limestone", "coral-stone"], [3, 0.2, 6], "slab", GROUND),
  def("stairway-stone", "Stone stairway", "urban", "stairway", ALL, ["granite", "sandstone", "limestone", "coral-stone"], [2, 1.5, 3], "stairs", GROUND),
  def("grand-staircase", "Grand staircase", "urban", "grand-staircase", [BQ, RN], ["limestone", "sandstone", "granite"], [8, 3, 8], "stairs", GROUND),
  def("courtyard-paving", "Courtyard paving", "urban", "courtyard-paving", ALL, ["limestone", "coral-stone", "sandstone", "granite"], [6, 0.1, 6], "slab", GROUND),
  def("plaza-paving", "Plaza paving", "urban", "plaza-paving", ALL, ["limestone", "granite", "sandstone"], [12, 0.2, 12], "slab", GROUND),
  def("fountain", "Fountain", "urban", "fountain", [BQ, RN, SW], ["limestone", "sandstone", "bronze", "coral-stone"], [2.4, 1.6, 2.4], "carved", {
    below: { categories: ["foundation"], kinds: ["courtyard-paving", "plaza-paving", "street-paving"], min: 1, label: "paving or a foundation" },
  }),
  def("garden-bed", "Garden bed", "urban", "garden-bed", ALL, ["limestone", "sandstone", "granite", "coral-stone"], [3, 0.4, 3], "box", GROUND),
  def("water-channel", "Water channel", "urban", "water-channel", ALL, ["limestone", "sandstone", "granite", "coral-stone"], [3, 0.3, 0.5], "slab", GROUND),
  def("retaining-wall", "Retaining wall", "urban", "retaining-wall", ALL, ["granite", "limestone", "sandstone", "coral-stone", "fired-brick"], [4, 2, 0.8], "box", GROUND),
];

const BY_ID = new Map(COMPONENT_LIBRARY.map((c) => [c.id, c]));
export const getDef = (id: string): ComponentDef | undefined => BY_ID.get(id);

export function defsForFamily(family: FamilyId): ComponentDef[] {
  return COMPONENT_LIBRARY.filter((c) => c.families.includes(family));
}
export function defsByCategory(category: ComponentCategory, family?: FamilyId): ComponentDef[] {
  return COMPONENT_LIBRARY.filter((c) => c.category === category && (!family || c.families.includes(family)));
}
