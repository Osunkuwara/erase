/**
 * Old World Architectural Grammar Engine — core data model.
 *
 * Pure data + pure functions. No React, no Three.js, no DOM: the renderer
 * (Phase 3) consumes these structures, never the other way round.
 *
 * Content-layer note: everything in this module is EXPANSION / art-direction.
 * It does not touch manuscript canon and makes no claims about lost
 * civilisations. Families are "inspired by" real building traditions.
 */

export const FAMILY_IDS = [
  "african-monumental-stone",
  "swahili-coastal",
  "rock-hewn",
  "renaissance-classical",
  "baroque-monumental",
  "northern-vernacular",
] as const;
export type FamilyId = (typeof FAMILY_IDS)[number];

export const COMPONENT_CATEGORIES = [
  "foundation", "wall", "opening", "support", "roof", "ornament", "urban",
] as const;
export type ComponentCategory = (typeof COMPONENT_CATEGORIES)[number];

export type MaterialId =
  | "granite" | "limestone" | "sandstone" | "coral-stone" | "fired-brick"
  | "lime-plaster" | "earth-plaster" | "hardwood" | "mangrove-timber"
  | "bronze" | "copper" | "living-rock";

export type BuildingCategory =
  | "residence" | "courtyard-house" | "civic" | "monumental"
  | "urban-kit" | "workshop" | "harbour" | "vault";

export type ShapeHint =
  | "box" | "cylinder" | "curved" | "arch" | "dome" | "vault"
  | "gable" | "stairs" | "slab" | "carved";

export interface Vec3 { x: number; y: number; z: number }
/** w = along local X, h = vertical, d = along local Z. Metres. */
export interface Dimensions { w: number; h: number; d: number }

export interface BelowRule {
  /** Match by category OR by kind. */
  categories?: ComponentCategory[];
  kinds?: string[];
  min: number;
  label: string;
}

export interface ComponentRules {
  /** Must rest on things matching this rule (top ≈ my bottom, overlapping plan). */
  below?: BelowRule;
  /** Must sit inside a wall of one of these kinds (doors, windows, gates). */
  host?: { kinds: string[] };
  /** Must touch a component of these categories (ornament). */
  attach?: { categories: ComponentCategory[] };
  /** May rest directly on terrain. */
  ground?: boolean;
  /** Carved from living rock: no external support needed. */
  selfSupporting?: boolean;
}

export interface ComponentDef {
  id: string;
  name: string;
  category: ComponentCategory;
  kind: string;
  families: readonly FamilyId[];
  materials: readonly MaterialId[];
  defaultMaterial: MaterialId;
  size: Dimensions;
  shape: ShapeHint;
  rules: ComponentRules;
  /** Short art-direction note. Never a historical claim. */
  note?: string;
}

export interface PlacedComponent {
  id: string;
  defId: string;
  material: MaterialId;
  /** x,z = centre of footprint; y = bottom. */
  position: Vec3;
  /** Degrees about Y. Editor snaps to 90 (or 15 for curved work). */
  rotationY: number;
  /** Optional per-instance size override. */
  size?: Dimensions;
  /** Ids this component structurally depends on. Derived, see resolveDependencies. */
  dependsOn: string[];
}

export type ValidationMode = "creative" | "civilisation";
export type IssuePhase = "placement" | "acceptance";

export interface Issue {
  code: string;
  severity: "error" | "warning";
  phase: IssuePhase;
  componentId?: string;
  message: string;
}

export interface ValidationResult {
  /** Creative mode always accepts; civilisation mode needs zero errors. */
  accepted: boolean;
  mode: ValidationMode;
  issues: Issue[];
  /** Rule violations downgraded to warnings by creative mode. */
  overridden: number;
  errors: number;
  warnings: number;
}

export interface Revision {
  rev: number;
  at: string; // ISO date
  authorId: string;
  summary: string;
  componentCount: number;
}

export const BLUEPRINT_SCHEMA_VERSION = 1;

export interface Blueprint {
  schemaVersion: number;
  id: string;
  authorId: string;
  name: string;
  family: FamilyId;
  category: BuildingCategory;
  components: PlacedComponent[];
  /** Derived bounding dimensions of the components. */
  dimensions: Dimensions;
  createdAt: string;
  updatedAt: string;
  revisions: Revision[];
  /** Content layer tag so Canon / Interpretation / Expansion / History stay separate. */
  contentLayer: "expansion";
}
