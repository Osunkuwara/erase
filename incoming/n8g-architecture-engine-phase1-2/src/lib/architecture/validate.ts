import { getDef } from "./components.ts";
import { getFamily } from "./families.ts";
import { EPS, boxOf, boxesTouch, planOverlap, sizeOf, topOf } from "./geometry.ts";
import type {
  Blueprint, ComponentDef, Issue, IssuePhase, PlacedComponent, ValidationMode, ValidationResult,
} from "./types.ts";

type Pair = { c: PlacedComponent; def: ComponentDef };

function resolveAll(comps: readonly PlacedComponent[]): Pair[] {
  const out: Pair[] = [];
  for (const c of comps) {
    const def = getDef(c.defId);
    if (def) out.push({ c, def });
  }
  return out;
}

/** Components that sit directly beneath `me` and satisfy its `below` rule. */
function supportersOf(me: Pair, all: Pair[]): Pair[] {
  const rule = me.def.rules.below;
  if (!rule) return [];
  const mb = boxOf(me.c, me.def);
  return all.filter((o) => {
    if (o.c.id === me.c.id) return false;
    const matches = (rule.categories?.includes(o.def.category) ?? false) || (rule.kinds?.includes(o.def.kind) ?? false);
    if (!matches) return false;
    if (Math.abs(topOf(o.c, o.def) - me.c.position.y) > EPS) return false;
    return planOverlap(boxOf(o.c, o.def), mb);
  });
}

/** Is `o` geometrically inside wall `w` (same axis, within span and height)? */
function insideWall(o: Pair, w: Pair): boolean {
  const ws = sizeOf(w.c, w.def), os = sizeOf(o.c, o.def);
  const dr = Math.abs(((o.c.rotationY - w.c.rotationY) % 180 + 180) % 180);
  if (dr > 1 && dr < 179) return false;
  const th = (w.c.rotationY * Math.PI) / 180;
  const dx = o.c.position.x - w.c.position.x, dz = o.c.position.z - w.c.position.z;
  const lx = dx * Math.cos(th) - dz * Math.sin(th);
  const lz = dx * Math.sin(th) + dz * Math.cos(th);
  if (Math.abs(lx) + os.w / 2 > ws.w / 2 + EPS) return false;
  if (Math.abs(lz) > ws.d / 2 + 0.3) return false;
  return o.c.position.y >= w.c.position.y - EPS && o.c.position.y + os.h <= w.c.position.y + ws.h + EPS;
}

function hostsOf(me: Pair, all: Pair[]): { geometric: Pair[]; compatible: Pair[] } {
  const rule = me.def.rules.host;
  const geometric = all.filter((w) => w.def.category === "wall" && w.c.id !== me.c.id && insideWall(me, w));
  const compatible = rule ? geometric.filter((w) => rule.kinds.includes(w.def.kind)) : [];
  return { geometric, compatible };
}

function attachTargets(me: Pair, all: Pair[]): Pair[] {
  const rule = me.def.rules.attach;
  if (!rule) return [];
  const mb = boxOf(me.c, me.def);
  return all.filter((o) => o.c.id !== me.c.id && rule.categories.includes(o.def.category) &&
    boxesTouch(boxOf(o.c, o.def), mb, 0.3));
}

/** Derive `dependsOn` for every component from the structural rules. Pure. */
export function resolveDependencies(comps: readonly PlacedComponent[]): PlacedComponent[] {
  const all = resolveAll(comps);
  const byId = new Map(all.map((p) => [p.c.id, p]));
  return comps.map((c) => {
    const me = byId.get(c.id);
    if (!me) return { ...c, dependsOn: [] };
    const ids = new Set<string>();
    if (!me.def.rules.ground && !me.def.rules.selfSupporting) supportersOf(me, all).forEach((p) => ids.add(p.c.id));
    hostsOf(me, all).compatible.forEach((p) => ids.add(p.c.id));
    attachTargets(me, all).forEach((p) => ids.add(p.c.id));
    return { ...c, dependsOn: [...ids].sort() };
  });
}

/** All components that (transitively) depend on `id`. */
export function dependentsOf(comps: readonly PlacedComponent[], id: string): string[] {
  const found = new Set<string>();
  const queue = [id];
  while (queue.length) {
    const cur = queue.pop()!;
    for (const c of comps) if (!found.has(c.id) && c.dependsOn.includes(cur)) { found.add(c.id); queue.push(c.id); }
  }
  return [...found];
}

export function validateBlueprint(bp: Pick<Blueprint, "family" | "components">, mode: ValidationMode = "civilisation"): ValidationResult {
  const raw: Issue[] = [];
  const push = (code: string, phase: IssuePhase, componentId: string, message: string, severity: "error" | "warning" = "error") =>
    raw.push({ code, severity, phase, componentId, message });

  const family = getFamily(bp.family);
  const all = resolveAll(bp.components);
  const seen = new Set<string>();

  for (const c of bp.components) {
    if (!getDef(c.defId)) push("unknown-component", "placement", c.id, `Unknown component "${c.defId}".`);
  }

  for (const me of all) {
    const { c, def } = me;
    const label = `${def.name} (${c.id})`;
    const s = sizeOf(c, def);

    if (!def.families.includes(bp.family)) push("wrong-family", "placement", c.id, `${label} does not belong to the ${family.name} family.`);
    if (!def.materials.includes(c.material)) push("bad-material", "placement", c.id, `${label} cannot be built from ${c.material}.`);
    else if (!family.materials.includes(c.material)) push("family-material", "placement", c.id, `${family.name} does not use ${c.material}.`);
    if (!(s.w > 0 && s.h > 0 && s.d > 0) || s.w > 80 || s.h > 40 || s.d > 80) push("bad-size", "placement", c.id, `${label} has an invalid size.`);

    const dupKey = `${c.defId}|${c.position.x.toFixed(2)}|${c.position.y.toFixed(2)}|${c.position.z.toFixed(2)}|${c.rotationY}`;
    if (seen.has(dupKey)) push("duplicate", "placement", c.id, `${label} duplicates another component.`);
    seen.add(dupKey);

    const { below, host, attach, ground, selfSupporting } = def.rules;

    if (below && !ground && !selfSupporting) {
      const n = supportersOf(me, all).length;
      if (n < below.min) {
        push("unsupported", "placement", c.id, `${label} needs ${below.min > 1 ? `${below.min}+ of ` : ""}${below.label} directly beneath it (found ${n}).`);
      }
    }

    if (host) {
      const h = hostsOf(me, all);
      if (h.geometric.length === 0) push("no-host", "placement", c.id, `${label} must sit inside a wall section (aligned, within its span and height).`);
      else if (h.compatible.length === 0) push("incompatible-host", "placement", c.id, `${label} cannot be set into a ${h.geometric[0].def.name.toLowerCase()}.`);
    }

    if (attach && attachTargets(me, all).length === 0) {
      push("floating-ornament", "placement", c.id, `${label} must be attached to a wall, opening or support.`);
    }

    if (family.columnOrder && def.kind === "column-shaft") {
      const mb = boxOf(c, def);
      const cap = all.some((o) => o.def.kind === "column-capital" && Math.abs(o.c.position.y - topOf(c, def)) <= EPS && planOverlap(boxOf(o.c, o.def), mb));
      if (!cap) push("missing-capital", "acceptance", c.id, `${label} needs a capital in the ${family.name} order.`);
    }
    if (def.kind === "column-capital" && !all.some((o) => o.def.kind === "column-shaft" || o.def.kind === "pillar")) {
      push("orphan-capital", "acceptance", c.id, `${label} has no shaft.`, "warning");
    }
  }

  if (bp.components.length === 0) raw.push({ code: "empty", severity: "warning", phase: "acceptance", message: "Blueprint has no components." });

  let overridden = 0;
  const issues = raw.map((i) => {
    if (mode === "creative" && i.severity === "error") { overridden++; return { ...i, severity: "warning" as const }; }
    return i;
  });
  const errors = issues.filter((i) => i.severity === "error").length;
  return { accepted: errors === 0, mode, issues, overridden, errors, warnings: issues.length - errors };
}
