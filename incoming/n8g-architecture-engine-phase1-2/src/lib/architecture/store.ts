import { parseBlueprint, serializeBlueprint } from "./blueprint.ts";
import type { Blueprint } from "./types.ts";

/** Minimal async key-value contract. Adapters (idb-keyval, localStorage, server) are wired in Phase 4. */
export interface KV {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

const NS = "n8g-arch:";
const k = {
  bp: (id: string) => `${NS}bp:${id}`,
  pending: (id: string) => `${NS}bp:${id}:pending`,
  index: `${NS}index`,
  auto: (slot: "a" | "b", author: string) => `${NS}auto:${author}:${slot}`,
};

export interface BlueprintIndexEntry { id: string; name: string; family: string; updatedAt: string }

export function createBlueprintStore(kv: KV) {
  async function readIndex(): Promise<BlueprintIndexEntry[]> {
    const raw = await kv.get(k.index);
    if (!raw) return [];
    try { const v = JSON.parse(raw); return Array.isArray(v) ? v : []; } catch { return []; }
  }

  return {
    /** Two-phase write: pending copy first, then primary, then clear pending. A crash between steps is recoverable. */
    async save(bp: Blueprint): Promise<void> {
      const json = serializeBlueprint(bp);
      await kv.set(k.pending(bp.id), json);
      await kv.set(k.bp(bp.id), json);
      const idx = (await readIndex()).filter((e) => e.id !== bp.id);
      idx.push({ id: bp.id, name: bp.name, family: bp.family, updatedAt: bp.updatedAt });
      await kv.set(k.index, JSON.stringify(idx));
      await kv.delete(k.pending(bp.id));
    },

    /** Prefer the primary; if it is missing or corrupt, fall back to the pending copy. */
    async load(id: string): Promise<{ blueprint: Blueprint; recovered: boolean } | null> {
      const primary = await kv.get(k.bp(id));
      if (primary) { const r = parseBlueprint(primary); if (r.ok) return { blueprint: r.blueprint, recovered: false }; }
      const pending = await kv.get(k.pending(id));
      if (pending) { const r = parseBlueprint(pending); if (r.ok) return { blueprint: r.blueprint, recovered: true }; }
      return null;
    },

    list: readIndex,

    async remove(id: string): Promise<void> {
      await kv.delete(k.bp(id)); await kv.delete(k.pending(id));
      await kv.set(k.index, JSON.stringify((await readIndex()).filter((e) => e.id !== id)));
    },

    /** Alternating A/B autosave slots with a sequence number; a torn write never destroys the previous good slot. */
    async autosave(authorId: string, bp: Blueprint, seq: number): Promise<void> {
      const slot = seq % 2 === 0 ? "a" : "b";
      await kv.set(k.auto(slot, authorId), JSON.stringify({ seq, json: serializeBlueprint(bp) }));
    },

    async recoverAutosave(authorId: string): Promise<{ blueprint: Blueprint; seq: number } | null> {
      let best: { blueprint: Blueprint; seq: number } | null = null;
      for (const slot of ["a", "b"] as const) {
        const raw = await kv.get(k.auto(slot, authorId));
        if (!raw) continue;
        try {
          const { seq, json } = JSON.parse(raw) as { seq: number; json: string };
          const r = parseBlueprint(json);
          if (r.ok && typeof seq === "number" && (!best || seq > best.seq)) best = { blueprint: r.blueprint, seq };
        } catch { /* torn slot: ignore */ }
      }
      return best;
    },
  };
}
