import type { FamilyId, MaterialId } from "./types.ts";

export interface FamilyDef {
  id: FamilyId;
  name: string;
  /** Materials this family may use at all (component lists narrow further). */
  materials: readonly MaterialId[];
  /** Classical orders: a column shaft must have a base below and a capital above. */
  columnOrder: boolean;
  /** Typical wall height range (m) — used by the editor for sensible defaults. */
  defaultWallHeight: number;
  /** Visual identity cues so families stay distinguishable. */
  identity: string[];
  /** Always "expansion". Inspired-by language only; never a claim about a site or people. */
  contentLayer: "expansion";
  inspiredBy: string;
}

export const FAMILIES: Record<FamilyId, FamilyDef> = {
  "african-monumental-stone": {
    id: "african-monumental-stone", name: "African Monumental Stone",
    materials: ["granite", "sandstone", "hardwood", "earth-plaster"],
    columnOrder: false, defaultWallHeight: 3.2,
    identity: ["dry-stone coursing", "curved enclosures", "terraced platforms", "no mortar"],
    contentLayer: "expansion",
    inspiredBy: "Art direction inspired by southern African dry-stone building traditions. Not a depiction of any specific site.",
  },
  "swahili-coastal": {
    id: "swahili-coastal", name: "Swahili Coastal",
    materials: ["coral-stone", "lime-plaster", "mangrove-timber", "hardwood", "copper", "bronze"],
    columnOrder: false, defaultWallHeight: 3,
    identity: ["coral masonry", "lime plaster", "carved doors", "inward courtyards", "shaded verandas"],
    contentLayer: "expansion",
    inspiredBy: "Art direction inspired by East African coastal stone-town house forms.",
  },
  "rock-hewn": {
    id: "rock-hewn", name: "Rock-Hewn",
    materials: ["living-rock", "sandstone", "granite", "hardwood", "bronze"],
    columnOrder: false, defaultWallHeight: 3.5,
    identity: ["subtractive carving", "monolithic forms", "tunnels", "ceremonial passages"],
    contentLayer: "expansion",
    inspiredBy: "Art direction inspired by rock-cut architecture traditions.",
  },
  "renaissance-classical": {
    id: "renaissance-classical", name: "Renaissance Classical",
    materials: ["limestone", "sandstone", "granite", "bronze", "copper", "lime-plaster", "hardwood"],
    columnOrder: true, defaultWallHeight: 5.2,
    identity: ["proportioned orders", "symmetry", "pediments", "domes", "round arches"],
    contentLayer: "expansion",
    inspiredBy: "Art direction inspired by Renaissance revival of classical architectural orders.",
  },
  "baroque-monumental": {
    id: "baroque-monumental", name: "Baroque Monumental",
    materials: ["limestone", "sandstone", "granite", "bronze", "copper", "lime-plaster"],
    columnOrder: true, defaultWallHeight: 6,
    identity: ["ceremonial axes", "grand stairs", "sculptural facades", "fountains", "formal gardens"],
    contentLayer: "expansion",
    inspiredBy: "Art direction inspired by Baroque urban and palace composition.",
  },
  "northern-vernacular": {
    id: "northern-vernacular", name: "Northern European Vernacular",
    materials: ["fired-brick", "hardwood", "limestone", "granite", "lime-plaster", "copper"],
    columnOrder: false, defaultWallHeight: 3.2,
    identity: ["brick masonry", "timber framing", "steep roofs", "stepped gables", "dense streets"],
    contentLayer: "expansion",
    inspiredBy: "Art direction inspired by northern European brick and half-timber town building.",
  },
};

export const getFamily = (id: FamilyId): FamilyDef => FAMILIES[id];
