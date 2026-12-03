import { test } from "node:test";
import assert from "node:assert/strict";
import * as A from "../index.ts";

const NOW = "2026-12-03T00:00:00.000Z";
const mk = (family: A.FamilyId = "african-monumental-stone") =>
  A.createBlueprint({ id: "t", authorId: "u1", name: "t", family, category: "residence", now: NOW });
const comp = (id: string, defId: string, x: number, y: number, z: number, o: Partial<A.PlacedComponent> = {}): A.PlacedComponent => ({
  id, defId, material: A.getDef(defId)!.defaultMaterial, position: { x, y, z }, rotationY: 0, dependsOn: [], ...o,
});
const codes = (bp: Pick<A.Blueprint, "family" | "components">, mode: A.ValidationMode = "civilisation") =>
  A.validateBlueprint(bp, mode).issues.map((i) => i.code);

// ───────── library ─────────
test("library has 30+ components covering every category and family", () => {
  assert.ok(A.COMPONENT_LIBRARY.length >= 30);
  for (const cat of A.COMPONENT_CATEGORIES) assert.ok(A.defsByCategory(cat).length >= 4, cat);
  for (const f of A.FAMILY_IDS) assert.ok(A.defsForFamily(f).length >= 15, f);
  assert.equal(new Set(A.COMPONENT_LIBRARY.map((c) => c.id)).size, A.COMPONENT_LIBRARY.length, "unique ids");
});

test("every def is internally consistent", () => {
  for (const d of A.COMPONENT_LIBRARY) {
    assert.ok(d.materials.includes(d.defaultMaterial), d.id);
    assert.ok(d.size.w > 0 && d.size.h > 0 && d.size.d > 0, d.id);
    for (const m of d.materials) assert.ok(A.MATERIALS[m], `${d.id}: ${m}`);
    assert.ok(d.families.some((f) => d.materials.some((m) => A.FAMILIES[f].materials.includes(m))), `${d.id} has no family-valid material`);
    if (d.rules.host) for (const k of d.rules.host.kinds) assert.ok(A.COMPONENT_LIBRARY.some((w) => w.category === "wall" && w.kind === k), `${d.id}: host kind ${k}`);
  }
});

test("families stay distinct: each has signature components no other family owns", () => {
  const sig: Record<A.FamilyId, string> = {
    "african-monumental-stone": "dry-stone-wall", "swahili-coastal": "door-carved-swahili", "rock-hewn": "rock-cut-entrance",
    "renaissance-classical": "pediment", "baroque-monumental": "grand-staircase", "northern-vernacular": "stepped-gable",
  };
  for (const f of A.FAMILY_IDS) assert.ok(A.getDef(sig[f])!.families.includes(f));
  assert.deepEqual(A.getDef("dry-stone-wall")!.families, ["african-monumental-stone"]);
  assert.deepEqual(A.getDef("door-carved-swahili")!.families, ["swahili-coastal"]);
  assert.deepEqual(A.getDef("stepped-gable")!.families, ["northern-vernacular"]);
  assert.ok(!A.getDef("pediment")!.families.includes("swahili-coastal"));
  for (const f of Object.values(A.FAMILIES)) assert.equal(f.contentLayer, "expansion");
});

// ───────────────────────── first playable milestone ─────────────────────────
test("Terraced City kits: 5 blueprints, all valid in strict civilisation mode", () => {
  const kits = A.buildTerracedCityKits();
  assert.equal(kits.length, 5);
  assert.deepEqual(kits.map((k) => k.family), ["african-monumental-stone", "swahili-coastal", "renaissance-classical", "baroque-monumental", "renaissance-classical"]);
  for (const k of kits) {
    const r = A.validateBlueprint(k, "civilisation");
    assert.equal(r.errors, 0, `${k.name}: ${r.issues.map((i) => i.message).join("; ")}`);
    assert.ok(r.accepted);
    assert.ok(k.components.length >= 20);
    assert.equal(k.contentLayer, "expansion");
  }
});

test("kits actually exercise every component category", () => {
  const used = new Set<string>();
  for (const k of A.buildTerracedCityKits()) for (const c of k.components) used.add(A.getDef(c.defId)!.category);
  assert.deepEqual([...used].sort(), [...A.COMPONENT_CATEGORIES].sort());
});

test("kits are deterministic", () => {
  assert.equal(JSON.stringify(A.buildTerracedCityKits()), JSON.stringify(A.buildTerracedCityKits()));
});

// ───────────────────────── structural validation (negative cases) ─────────────────────────
test("wall without foundation is rejected; with foundation accepted; creative overrides", () => {
  const wall = comp("w", "dry-stone-wall", 0, 0.4, 0);
  assert.ok(codes({ family: "african-monumental-stone", components: [wall] }).includes("unsupported"));
  const fnd = comp("f", "stone-platform", 0, 0, 0, { material: "granite" });
  assert.deepEqual(codes({ family: "african-monumental-stone", components: [fnd, wall] }), []);
  // wrong height = floating
  assert.ok(codes({ family: "african-monumental-stone", components: [fnd, { ...wall, position: { x: 0, y: 1.5, z: 0 } }] }).includes("unsupported"));
  const c = A.validateBlueprint({ family: "african-monumental-stone", components: [wall] }, "creative");
  assert.ok(c.accepted); assert.equal(c.errors, 0); assert.equal(c.overridden, 1); assert.ok(c.warnings >= 1);
});

test("roof needs two supports", () => {
  const f = comp("f", "stone-platform", 0, 0, 0, { material: "granite" });
  const w1 = comp("w1", "dry-stone-wall", -1, 0.4, 0);
  const w2 = comp("w2", "dry-stone-wall", 1, 0.4, 0);
  const roof = comp("r", "roof-timber", 0, 3.4, 0);
  const base = { family: "african-monumental-stone" as const };
  assert.ok(codes({ ...base, components: [f, w1, roof] }).includes("unsupported"));
  assert.deepEqual(codes({ ...base, components: [f, w1, w2, roof] }), []);
});

test("openings must fit inside a compatible wall", () => {
  const f = comp("f", "stone-platform", 0, 0, 0, { material: "coral-stone" });
  const w = comp("w", "coral-masonry-wall", 0, 0.4, 0);
  const base = { family: "swahili-coastal" as const };
  const door = comp("d", "door-carved-swahili", 0, 0.4, 0);
  assert.deepEqual(codes({ ...base, components: [f, w, door] }), []);
  assert.ok(codes({ ...base, components: [f, w, { ...door, position: { x: 1.2, y: 0.4, z: 0 } }] }).includes("no-host"), "overhangs wall end");
  assert.ok(codes({ ...base, components: [f, w, { ...door, position: { x: 0, y: 2, z: 0 } }] }).includes("no-host"), "pokes above wall");
  assert.ok(codes({ ...base, components: [f, w, { ...door, rotationY: 90 }] }).includes("no-host"), "wrong orientation");
  assert.ok(codes({ ...base, components: [f, door] }).includes("no-host"), "no wall");
  const timberWall = comp("tw", "timber-frame-wall", 0, 0.4, 0, { material: "mangrove-timber" });
  assert.ok(codes({ ...base, components: [f, timberWall, door] }).includes("incompatible-host"), "carved Swahili door not valid in a timber-frame wall");
});

test("classical columns need base, shaft and capital; arches need compatible supports", () => {
  const base = { family: "renaissance-classical" as const };
  const f = comp("f", "stepped-foundation", 0, 0, 0, { material: "limestone" });
  const b = comp("b", "column-base", 0, 0.8, 0, { material: "limestone" });
  const s = comp("s", "column-shaft", 0, 1.2, 0, { material: "limestone" });
  const cap = comp("c", "column-capital", 0, 5.6, 0, { material: "limestone" });
  assert.ok(codes({ ...base, components: [f, s, cap] }).includes("unsupported"), "shaft w/o base");
  assert.ok(codes({ ...base, components: [f, b, s] }).includes("missing-capital"), "shaft w/o capital");
  assert.deepEqual(codes({ ...base, components: [f, b, s, cap] }), []);
  // capital may be absent at placement time (acceptance-phase only)
  assert.equal(A.validateBlueprint({ ...base, components: [f, b, s] }).issues.find((i) => i.code === "missing-capital")!.phase, "acceptance");
  const arch = comp("a", "free-arch", 1.5, 6, 0, { material: "limestone" });
  const cap2 = comp("c2", "column-capital", 3, 5.6, 0, { material: "limestone" });
  const s2 = comp("s2", "column-shaft", 3, 1.2, 0, { material: "limestone" });
  const b2 = comp("b2", "column-base", 3, 0.8, 0, { material: "limestone" });
  assert.ok(codes({ ...base, components: [f, b, s, cap, arch] }).includes("unsupported"), "arch on one support");
  assert.deepEqual(codes({ ...base, components: [f, b, s, cap, b2, s2, cap2, arch] }), []);
});

test("material and family compatibility", () => {
  const f = comp("f", "stone-platform", 0, 0, 0, { material: "granite" });
  assert.ok(codes({ family: "african-monumental-stone", components: [{ ...f, material: "hardwood" }] }).includes("bad-material"));
  assert.ok(codes({ family: "african-monumental-stone", components: [f, comp("p", "pediment", 0, 0.4, 0)] }).includes("wrong-family"));
  assert.ok(codes({ family: "northern-vernacular", components: [comp("w", "coral-masonry-wall", 0, 0, 0)] }).includes("wrong-family"));
  // def allows copper roofs but the family bans it
  assert.ok(codes({ family: "african-monumental-stone", components: [{ ...comp("r", "roof-flat", 0, 0, 0), material: "limestone" }] }).includes("family-material"));
  assert.ok(codes({ family: "swahili-coastal", components: [{ id: "x", defId: "nope", material: "granite", position: { x: 0, y: 0, z: 0 }, rotationY: 0, dependsOn: [] }] }).includes("unknown-component"));
});

test("ornament must attach; duplicates and bad sizes flagged", () => {
  assert.ok(codes({ family: "swahili-coastal", components: [comp("o", "relief-panel", 0, 0, 0, { material: "limestone" })] }).includes("floating-ornament"));
  const f = comp("f", "stone-platform", 0, 0, 0, { material: "granite" });
  assert.ok(codes({ family: "african-monumental-stone", components: [f, { ...f, id: "f2" }] }).includes("duplicate"));
  assert.ok(codes({ family: "african-monumental-stone", components: [{ ...f, size: { w: 0, h: 1, d: 1 } }] }).includes("bad-size"));
});

test("rock-hewn structures are self-supporting", () => {
  const w = comp("w", "rock-cut-wall", 0, 0, 0);
  const e = comp("e", "rock-cut-entrance", 0, 0, 0);
  const v = comp("v", "carved-vault", 0, 3.5, 0);
  assert.deepEqual(codes({ family: "rock-hewn", components: [w, e, v] }), []);
});

test("dependencies are derived and transitive", () => {
  const k = A.buildTerracedCityKits()[1];
  const door = k.components.find((c) => c.defId === "door-carved-swahili")!;
  const wall = k.components.find((c) => k.components.some((d) => d.id === door.id && d.dependsOn.includes(c.id)) && c.defId === "coral-masonry-wall")!;
  assert.ok(wall, "door depends on its host wall");
  const lintel = k.components.find((c) => c.defId === "carved-lintel")!;
  assert.ok(lintel.dependsOn.includes(door.id));
  const dependents = A.dependentsOf(k.components, k.components[0].id);
  assert.ok(dependents.length > 10, "platform underpins most of the house");
  assert.ok(dependents.includes(door.id));
});

// ───────────────────────── editor ─────────────────────────
test("grid snapping, rotation and auto-elevation", () => {
  let ed = A.createEditor(mk(), { mode: "civilisation", grid: 0.5 });
  ed = A.setCursor(ed, "stone-platform", "granite");
  let r = A.place(ed, 0.2, 0.3); ed = r.state;
  assert.deepEqual(r.placed!.position, { x: 0, y: 0, z: 0.5 }); // 0.3 → 0.5
  ed = A.setCursor(ed, "dry-stone-wall");
  ed = A.rotateCursor(ed); assert.equal(ed.cursor!.rotationY, 90);
  ed = A.rotateCursor(ed, 3); assert.equal(ed.cursor!.rotationY, 0);
  ed = A.rotateCursor(ed, -1); assert.equal(ed.cursor!.rotationY, 270);
  r = A.place(ed, 1.1, 0.4); ed = r.state;
  assert.equal(r.placed!.position.y, 0.4, "wall auto-rests on platform top");
  assert.equal(r.placed!.position.x, 1);
  assert.equal(ed.blueprint.components.length, 2);
  assert.ok(r.placed!.dependsOn.length === 0, "deps are on the committed blueprint");
  assert.equal(ed.blueprint.components[1].dependsOn[0], "c1");
});

test("civilisation mode blocks invalid placement; creative mode allows it", () => {
  let ed = A.setCursor(A.createEditor(mk(), { mode: "civilisation" }), "dry-stone-wall");
  const blocked = A.place(ed, 0, 0);
  assert.equal(blocked.placed, null);
  assert.ok(blocked.issues.some((i) => i.code === "unsupported"));
  assert.equal(blocked.state.blueprint.components.length, 0);
  ed = A.setMode(ed, "creative");
  const ok = A.place(ed, 0, 0);
  assert.ok(ok.placed); assert.ok(ok.issues.every((i) => i.severity === "warning"));
  // civilisation mode accepts shaft placement before capital exists (acceptance-phase rule)
  let cv = A.createEditor(mk("renaissance-classical"), { mode: "civilisation" });
  cv = A.place(A.setCursor(cv, "stepped-foundation", "limestone"), 0, 0).state;
  cv = A.place(A.setCursor(cv, "column-base", "limestone"), 0, 0).state;
  const shaft = A.place(A.setCursor(cv, "column-shaft", "limestone"), 0, 0);
  assert.ok(shaft.placed && shaft.placed.position.y === 1.2);
  assert.ok(A.inspect(shaft.state).issues.some((i) => i.code === "missing-capital"));
});

test("undo / redo", () => {
  let ed = A.setCursor(A.createEditor(mk()), "stone-platform", "granite");
  ed = A.place(ed, 0, 0).state; ed = A.place(ed, 10, 0).state;
  assert.equal(ed.blueprint.components.length, 2);
  ed = A.undo(ed); assert.equal(ed.blueprint.components.length, 1);
  ed = A.undo(ed); assert.equal(ed.blueprint.components.length, 0);
  assert.equal(A.undo(ed).blueprint.components.length, 0, "undo at empty is a no-op");
  ed = A.redo(ed); ed = A.redo(ed); assert.equal(ed.blueprint.components.length, 2);
  assert.equal(A.redo(ed).blueprint.components.length, 2);
  ed = A.undo(ed); ed = A.place(ed, 20, 0).state;
  assert.equal(ed.future.length, 0, "new action clears redo");
  // ids stay unique across undo + new placement
  assert.equal(new Set(ed.blueprint.components.map((c) => c.id)).size, ed.blueprint.components.length);
});

test("copy / paste / move / rotate / delete / replace", () => {
  let ed = A.setCursor(A.createEditor(mk()), "stone-platform", "granite");
  ed = A.place(ed, 0, 0).state;
  ed = A.place(A.setCursor(ed, "dry-stone-wall"), 0, 0).state;
  ed = A.select(ed, "c1"); ed = A.select(ed, "c2", true);
  assert.deepEqual(ed.selection, ["c1", "c2"]);
  ed = A.copySelection(ed);
  ed = A.paste(ed, 20, 10);
  assert.equal(ed.blueprint.components.length, 4);
  const [p1, p2] = ed.blueprint.components.slice(2);
  assert.equal(p1.position.x, 20); assert.equal(p1.position.z, 10);
  assert.equal(p2.position.y, 0.4, "vertical relationships preserved");
  assert.ok(p2.dependsOn.includes(p1.id), "pasted wall depends on pasted platform, not the original");
  assert.equal(new Set(ed.blueprint.components.map((c) => c.id)).size, 4);
  assert.deepEqual(A.inspect(ed).errors, 0);

  ed = A.select(ed, p2.id); ed = A.rotateSelection(ed);
  assert.equal(ed.blueprint.components.at(-1)!.rotationY, 90);
  ed = A.moveSelection(ed, 1, 0);
  assert.equal(ed.blueprint.components.at(-1)!.position.x, 21);
  ed = A.replaceSelection(ed, "block-wall");
  assert.equal(ed.blueprint.components.at(-1)!.defId, "block-wall");
  assert.equal(ed.blueprint.components.at(-1)!.material, "granite", "compatible material kept");
  ed = A.replaceSelection(ed, "brick-wall");
  assert.equal(ed.blueprint.components.at(-1)!.material, "fired-brick", "incompatible material reset to default");

  // delete w/o cascade leaves an orphan that inspection reports; cascade removes it
  const orphaned = A.deleteSelection(A.select(ed, p1.id));
  assert.equal(orphaned.blueprint.components.length, 3);
  assert.ok(A.validateBlueprint(orphaned.blueprint, "civilisation").errors > 0);
  const cascaded = A.deleteSelection(A.select(ed, p1.id), true);
  assert.equal(cascaded.blueprint.components.length, 2);
  assert.equal(A.validateBlueprint(cascaded.blueprint, "civilisation").errors, 0);
  assert.equal(A.undo(cascaded).blueprint.components.length, 4);
});

test("revision history grows and is capped", () => {
  let ed = A.setCursor(A.createEditor(mk()), "garden-bed", "granite");
  for (let i = 0; i < 120; i++) ed = A.place(ed, i * 4, 0).state;
  assert.equal(ed.blueprint.revisions.length, 100);
  assert.equal(ed.blueprint.revisions.at(-1)!.rev, 120);
  assert.equal(ed.blueprint.revisions.at(-1)!.componentCount, 120);
  assert.ok(ed.past.length <= 200);
});

// ───────────────────────── persistence ─────────────────────────
test("blueprint JSON round-trips exactly", () => {
  for (const k of A.buildTerracedCityKits()) {
    const r = A.parseBlueprint(A.serializeBlueprint(k));
    assert.ok(r.ok);
    if (r.ok) assert.deepEqual(r.blueprint, k);
  }
});

test("parse rejects bad / future / malformed data without throwing", () => {
  const k = A.buildTerracedCityKits()[0];
  const bad = (o: unknown) => A.parseBlueprint(JSON.stringify(o));
  assert.equal(A.parseBlueprint("{nope").ok, false);
  assert.equal(A.parseBlueprint("null").ok, false);
  assert.equal(bad({ ...k, schemaVersion: 99 }).ok, false);
  assert.match((bad({ ...k, schemaVersion: 99 }) as { error: string }).error, /newer/);
  assert.equal(bad({ ...k, family: "atlantean" }).ok, false);
  assert.equal(bad({ ...k, components: [{ id: "x" }] }).ok, false);
  assert.equal(bad({ ...k, schemaVersion: undefined }).ok, false);
});

test("instantiateBlueprint stamps with rotation, fresh ids and remapped dependencies", () => {
  const k = A.buildTerracedCityKits()[1];
  const placed = A.instantiateBlueprint(k, { x: 100, y: 0, z: 50 }, 90, "h");
  assert.equal(placed.length, k.components.length);
  assert.ok(placed.every((c) => c.id.startsWith("h")));
  const ids = new Set(placed.map((c) => c.id));
  assert.ok(placed.every((c) => c.dependsOn.every((d) => ids.has(d))));
  // still structurally valid after rotating 90° about the origin and translating
  assert.equal(A.validateBlueprint({ family: k.family, components: placed }, "civilisation").errors, 0);
  assert.equal(A.validateBlueprint({ family: k.family, components: A.instantiateBlueprint(k, { x: 0, y: 0, z: 0 }, 180) }, "civilisation").errors, 0);
});

function memKV(): A.KV & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, get: async (k) => map.get(k) ?? null, set: async (k, v) => { map.set(k, v); }, delete: async (k) => { map.delete(k); } };
}

test("store: save / list / load / remove", async () => {
  const kv = memKV(); const st = A.createBlueprintStore(kv);
  const [a, b] = A.buildTerracedCityKits();
  await st.save(a); await st.save(b); await st.save(a);
  assert.equal((await st.list()).length, 2);
  assert.deepEqual((await st.load(a.id))!.blueprint, a);
  assert.equal((await st.load(a.id))!.recovered, false);
  assert.equal(await st.load("missing"), null);
  await st.remove(a.id);
  assert.equal((await st.list()).length, 1);
  assert.equal(await st.load(a.id), null);
});

test("store: crash between phases is recoverable", async () => {
  const kv = memKV(); const st = A.createBlueprintStore(kv);
  const a = A.buildTerracedCityKits()[0];
  await st.save(a);
  // simulate torn primary write + intact pending copy
  const json = kv.map.get("n8g-arch:bp:" + a.id)!;
  kv.map.set("n8g-arch:bp:" + a.id, json.slice(0, 40));
  kv.map.set("n8g-arch:bp:" + a.id + ":pending", json);
  const got = await st.load(a.id);
  assert.ok(got && got.recovered); assert.deepEqual(got!.blueprint, a);
  // both corrupt → null, never throws
  kv.map.set("n8g-arch:bp:" + a.id + ":pending", "garbage");
  assert.equal(await st.load(a.id), null);
});

test("store: A/B autosave survives a torn latest slot", async () => {
  const kv = memKV(); const st = A.createBlueprintStore(kv);
  const [a, b] = A.buildTerracedCityKits();
  await st.autosave("u1", a, 1);   // slot b
  await st.autosave("u1", b, 2);   // slot a
  assert.equal((await st.recoverAutosave("u1"))!.blueprint.id, b.id);
  kv.map.set("n8g-arch:auto:u1:a", '{"seq":2,"json":"{broken');
  const rec = await st.recoverAutosave("u1");
  assert.equal(rec!.seq, 1); assert.equal(rec!.blueprint.id, a.id);
  assert.equal(await st.recoverAutosave("nobody"), null);
});

// ───────────────────────── performance helpers ─────────────────────────
test("instancing groups repeated components into few draw calls", () => {
  const k = A.buildTerracedCityKits()[2];
  const groups = A.groupForInstancing(k.components);
  assert.equal(groups.reduce((n, g) => n + g.count, 0), k.components.length);
  assert.ok(groups.length < k.components.length / 2, `${groups.length} groups for ${k.components.length} components`);
  const cols = groups.find((g) => g.defId === "column-shaft")!;
  assert.equal(cols.count, 6); assert.equal(cols.data.length, 6 * 7);
  assert.equal(cols.data[1], 1.2 + 4.4 / 2, "centre-Y");
});

test("validation scales: 3000 components in well under a second budget", () => {
  const comps: PlacedCompat[] = [];
  for (let i = 0; i < 3000; i++) comps.push(comp(`c${i}`, "street-paving", (i % 60) * 3, 0, Math.floor(i / 60) * 6));
  const t = performance.now();
  A.validateBlueprint({ family: "renaissance-classical", components: comps }, "civilisation");
  const ms = performance.now() - t;
  console.log(`# perf: 3000 components validated in ${ms.toFixed(0)}ms`);
  assert.ok(ms < 1500, `took ${ms.toFixed(0)}ms`);
});
type PlacedCompat = A.PlacedComponent;
