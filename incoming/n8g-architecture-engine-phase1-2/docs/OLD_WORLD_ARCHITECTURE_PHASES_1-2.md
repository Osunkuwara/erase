# Old World Architectural Grammar Engine — Phases 1–2

Content layer: **Expansion / art direction.** No manuscript canon touched. Families are "inspired by"
traditions; nothing here asserts a lost-civilisation theory or a verified historical claim about any site.

## Phase 1 — Inspection findings (what the repo actually is)

TanStack Start + React 19 + Vite on Cloudflare, Supabase for accounts/sharing, Zustand stores,
IndexedDB (idb-keyval) + localStorage for local persistence. `three` / R3F is used **only** by
`components/mask/MaskScene3D.tsx` (audio-reactive mask, with a Canvas2D fallback).

It does **not** contain: a 3D world, territories/regions, avatar or player-controller systems, world
navigation, physics, or a construction mode. The territory names (Ice Wall, Ancestral Republic, Sealed Vault,
Mojako Gate) appear only as audiobook chapter text in `src/lib/audiobooks.ts`. "Terraced City", "Council Ring",
"Pelan Island", "Quarry" and "Great Tree" appear nowhere.

Consequences:
* "Preserve regions / avatars / world navigation" is vacuously true; nothing was changed.
* Phase 3+ needs a **new** world scene (route + R3F canvas) rather than an extension of an existing one.
* If a separate world-game codebase exists, the engine below is renderer-agnostic and drops in unchanged.

## Phase 2 — Delivered: `src/lib/architecture/` (pure TypeScript, zero new dependencies)

| File | Role |
|---|---|
| types.ts | Family, component, material, blueprint, revision, validation types |
| materials.ts | 12 materials (granite … living rock, bronze, copper) |
| families.ts | 6 families, identity cues, inspired-by notes, classical-order flag |
| components.ts | 53 data-driven components across 7 categories |
| geometry.ts | Rotated AABBs, snapping, touch tests |
| validate.ts | Deterministic rules + dependency graph; creative-mode override |
| blueprint.ts | Create / revise / serialise / parse (versioned) / instantiate |
| editor.ts | Immutable editor: snap, rotate, preview, place, copy/paste, delete (cascade), replace, undo/redo |
| instancing.ts | Groups components for one InstancedMesh per (def, material) |
| store.ts | Storage-agnostic save/load, two-phase writes, A/B autosave recovery |
| kits.ts | Terraced City collection: 4 buildings + street/courtyard kit |

## Verification (run in this environment)
* Existing tests: 31/31 pass (unchanged). New: 27 engine tests. Full `npm test`: **58/58**.
* `tsc --strict` on the engine: clean.
* **Not run:** full-project `tsc`, ESLint, `vite build` — no `node_modules` and no network in the sandbox.
  Run `bun install && npm test && npx tsc --noEmit && npm run build` locally.

## Known limitations
* No renderer, no touch UI, no game-state integration yet (Phases 3–4).
* Validation is plan-view AABB + height matching; curved segments are approximated by their chord box.
* Spatial queries are O(n²). 4000 components validate in ~0.2 s; add a grid hash before settlements grow larger.
* Persistence is a KV interface only. Adapters to idb-keyval / Supabase are not written; **no multiplayer or shared-world persistence exists.**
* Civilisation-mode costs/growth (Phase 5) are not implemented; `MaterialDef.cost` is a placeholder.
