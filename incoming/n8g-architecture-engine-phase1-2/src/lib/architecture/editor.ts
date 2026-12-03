import { getDef } from "./components.ts";
import { withComponents } from "./blueprint.ts";
import { boxOf, pointInPlan, snap, snapAngle, topOf } from "./geometry.ts";
import { dependentsOf, validateBlueprint } from "./validate.ts";
import type { Blueprint, Issue, MaterialId, PlacedComponent, ValidationMode } from "./types.ts";

/**
 * Pure, immutable construction-editor state machine. The React/R3F layer
 * (Phase 3) holds one EditorState and calls these functions from touch handlers.
 */
export interface Cursor { defId: string; material: MaterialId; rotationY: number }

export interface EditorState {
  blueprint: Blueprint;
  mode: ValidationMode;
  grid: number;          // metres
  rotationStep: number;  // degrees
  selection: string[];
  clipboard: PlacedComponent[];
  past: PlacedComponent[][];
  future: PlacedComponent[][];
  nextId: number;
  cursor: Cursor | null;
}

const HISTORY_LIMIT = 200;

export function createEditor(blueprint: Blueprint, opts: { mode?: ValidationMode; grid?: number; rotationStep?: number } = {}): EditorState {
  const maxN = blueprint.components.reduce((m, c) => Math.max(m, Number(/^c(\d+)$/.exec(c.id)?.[1] ?? 0)), 0);
  return {
    blueprint, mode: opts.mode ?? "creative", grid: opts.grid ?? 0.5, rotationStep: opts.rotationStep ?? 90,
    selection: [], clipboard: [], past: [], future: [], nextId: maxN + 1, cursor: null,
  };
}

export function setCursor(ed: EditorState, defId: string, material?: MaterialId): EditorState {
  const def = getDef(defId);
  if (!def) return ed;
  const prev = ed.cursor;
  return { ...ed, cursor: { defId, material: material ?? def.defaultMaterial, rotationY: prev?.rotationY ?? 0 } };
}

export const setMode = (ed: EditorState, mode: ValidationMode): EditorState => ({ ...ed, mode });

/** Height at which `defId` would come to rest at (x,z): top of the highest valid support under that point. */
export function restingHeight(comps: readonly PlacedComponent[], defId: string, x: number, z: number): number {
  const def = getDef(defId);
  if (!def || def.rules.selfSupporting) return 0;
  const rule = def.rules.below;
  let best = 0;
  for (const c of comps) {
    const d = getDef(c.defId);
    if (!d) continue;
    const ok = rule
      ? (rule.categories?.includes(d.category) ?? false) || (rule.kinds?.includes(d.kind) ?? false)
      : def.rules.ground && (d.category === "foundation" || d.kind.endsWith("paving"));
    if (ok && pointInPlan(boxOf(c, d), x, z)) best = Math.max(best, topOf(c, d));
  }
  return best;
}

function commit(ed: EditorState, components: PlacedComponent[], summary: string, extra: Partial<EditorState> = {}): EditorState {
  const past = [...ed.past, ed.blueprint.components].slice(-HISTORY_LIMIT);
  return { ...ed, ...extra, past, future: [], blueprint: withComponents(ed.blueprint, components, summary) };
}

export interface PlacementPreview { component: PlacedComponent; issues: Issue[]; valid: boolean }

/** Ghost for the touch UI: snapped, auto-elevated, validated against the current blueprint. */
export function previewPlacement(ed: EditorState, x: number, z: number, y?: number): PlacementPreview | null {
  const cur = ed.cursor;
  const def = cur && getDef(cur.defId);
  if (!cur || !def) return null;
  const px = snap(x, ed.grid), pz = snap(z, ed.grid);
  const py = y ?? snap(restingHeight(ed.blueprint.components, cur.defId, px, pz), 0.05);
  const component: PlacedComponent = {
    id: `c${ed.nextId}`, defId: cur.defId, material: cur.material,
    position: { x: px, y: Math.round(py * 100) / 100, z: pz }, rotationY: cur.rotationY, dependsOn: [],
  };
  const res = validateBlueprint({ family: ed.blueprint.family, components: [...ed.blueprint.components, component] }, ed.mode);
  const issues = res.issues.filter((i) => i.componentId === component.id && i.phase === "placement");
  return { component, issues, valid: !issues.some((i) => i.severity === "error") };
}

export interface PlaceResult { state: EditorState; placed: PlacedComponent | null; issues: Issue[] }

/** Place the cursor component. Civilisation mode refuses invalid placements; creative mode permits them. */
export function place(ed: EditorState, x: number, z: number, y?: number): PlaceResult {
  const p = previewPlacement(ed, x, z, y);
  if (!p) return { state: ed, placed: null, issues: [] };
  if (!p.valid) return { state: ed, placed: null, issues: p.issues };
  const name = getDef(p.component.defId)!.name;
  const state = commit(ed, [...ed.blueprint.components, p.component], `Placed ${name}`, { selection: [p.component.id], nextId: ed.nextId + 1 });
  return { state, placed: p.component, issues: p.issues };
}

export function rotateCursor(ed: EditorState, steps = 1): EditorState {
  if (!ed.cursor) return ed;
  return { ...ed, cursor: { ...ed.cursor, rotationY: snapAngle(ed.cursor.rotationY + steps * ed.rotationStep, ed.rotationStep) } };
}

export function select(ed: EditorState, id: string | null, additive = false): EditorState {
  if (id === null) return { ...ed, selection: [] };
  if (!ed.blueprint.components.some((c) => c.id === id)) return ed;
  const sel = additive ? (ed.selection.includes(id) ? ed.selection.filter((s) => s !== id) : [...ed.selection, id]) : [id];
  return { ...ed, selection: sel };
}

function mapSelected(ed: EditorState, f: (c: PlacedComponent) => PlacedComponent, summary: string): EditorState {
  if (!ed.selection.length) return ed;
  const sel = new Set(ed.selection);
  return commit(ed, ed.blueprint.components.map((c) => (sel.has(c.id) ? f(c) : c)), summary);
}

export const rotateSelection = (ed: EditorState, steps = 1) =>
  mapSelected(ed, (c) => ({ ...c, rotationY: snapAngle(c.rotationY + steps * ed.rotationStep, ed.rotationStep) }), "Rotated selection");

export const moveSelection = (ed: EditorState, dx: number, dz: number, dy = 0) =>
  mapSelected(ed, (c) => ({ ...c, position: { x: snap(c.position.x + dx, ed.grid), y: Math.round((c.position.y + dy) * 100) / 100, z: snap(c.position.z + dz, ed.grid) } }), "Moved selection");

/** Delete the selection. With `cascade`, everything that structurally depends on it goes too. */
export function deleteSelection(ed: EditorState, cascade = false): EditorState {
  if (!ed.selection.length) return ed;
  const doomed = new Set(ed.selection);
  if (cascade) for (const id of ed.selection) dependentsOf(ed.blueprint.components, id).forEach((d) => doomed.add(d));
  return commit(ed, ed.blueprint.components.filter((c) => !doomed.has(c.id)), `Deleted ${doomed.size} component(s)`, { selection: [] });
}

/** Replace the selection's definition in place (same position/rotation). Material falls back to the new default if incompatible. */
export function replaceSelection(ed: EditorState, defId: string): EditorState {
  const def = getDef(defId);
  if (!def) return ed;
  return mapSelected(ed, (c) => ({ ...c, defId, size: undefined, material: def.materials.includes(c.material) ? c.material : def.defaultMaterial }), `Replaced with ${def.name}`);
}

export function copySelection(ed: EditorState): EditorState {
  const sel = new Set(ed.selection);
  return { ...ed, clipboard: ed.blueprint.components.filter((c) => sel.has(c.id)) };
}

/** Paste so the clipboard's plan centroid lands on the snapped (x,z). Vertical positions are preserved. */
export function paste(ed: EditorState, x: number, z: number): EditorState {
  if (!ed.clipboard.length) return ed;
  const cx = ed.clipboard.reduce((s, c) => s + c.position.x, 0) / ed.clipboard.length;
  const cz = ed.clipboard.reduce((s, c) => s + c.position.z, 0) / ed.clipboard.length;
  const dx = snap(x, ed.grid) - snap(cx, ed.grid), dz = snap(z, ed.grid) - snap(cz, ed.grid);
  let n = ed.nextId;
  const idMap = new Map<string, string>();
  const copies = ed.clipboard.map((c) => { const id = `c${n++}`; idMap.set(c.id, id); return { ...c, id, position: { ...c.position, x: c.position.x + dx, z: c.position.z + dz } }; });
  return commit(ed, [...ed.blueprint.components, ...copies], `Pasted ${copies.length} component(s)`, { selection: copies.map((c) => c.id), nextId: n });
}

export function undo(ed: EditorState): EditorState {
  const prev = ed.past.at(-1);
  if (!prev) return ed;
  return { ...ed, past: ed.past.slice(0, -1), future: [ed.blueprint.components, ...ed.future], blueprint: withComponents(ed.blueprint, prev, "Undo"), selection: [] };
}

export function redo(ed: EditorState): EditorState {
  const next = ed.future[0];
  if (!next) return ed;
  return { ...ed, future: ed.future.slice(1), past: [...ed.past, ed.blueprint.components], blueprint: withComponents(ed.blueprint, next, "Redo"), selection: [] };
}

/** Inspect step: full-blueprint validation in the current mode. */
export const inspect = (ed: EditorState) => validateBlueprint(ed.blueprint, ed.mode);
