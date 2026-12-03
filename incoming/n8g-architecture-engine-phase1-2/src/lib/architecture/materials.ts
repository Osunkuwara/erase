import type { MaterialId } from "./types.ts";

export interface MaterialDef {
  id: MaterialId;
  name: string;
  kind: "stone" | "brick" | "plaster" | "timber" | "metal" | "living-rock";
  /** sRGB hex used by the renderer as a base albedo. Hand-picked, muted, weathered. */
  color: string;
  roughness: number;
  metalness: number;
  /** Relative build effort; used later by civilisation mode. */
  cost: number;
}

export const MATERIALS: Record<MaterialId, MaterialDef> = {
  granite:           { id: "granite",           name: "Granite",            kind: "stone",       color: "#8d8a84", roughness: 0.92, metalness: 0,    cost: 5 },
  limestone:         { id: "limestone",         name: "Limestone",          kind: "stone",       color: "#cfc6b0", roughness: 0.88, metalness: 0,    cost: 4 },
  sandstone:         { id: "sandstone",         name: "Sandstone",          kind: "stone",       color: "#b98f62", roughness: 0.9,  metalness: 0,    cost: 3 },
  "coral-stone":     { id: "coral-stone",       name: "Coral stone",        kind: "stone",       color: "#d9cdb4", roughness: 0.95, metalness: 0,    cost: 3 },
  "fired-brick":     { id: "fired-brick",       name: "Fired brick",        kind: "brick",       color: "#9a4a33", roughness: 0.85, metalness: 0,    cost: 2 },
  "lime-plaster":    { id: "lime-plaster",      name: "Lime plaster",       kind: "plaster",     color: "#e8e1d0", roughness: 0.8,  metalness: 0,    cost: 2 },
  "earth-plaster":   { id: "earth-plaster",     name: "Earth plaster",      kind: "plaster",     color: "#a8744f", roughness: 0.97, metalness: 0,    cost: 1 },
  hardwood:          { id: "hardwood",          name: "Hardwood",           kind: "timber",      color: "#5b3a24", roughness: 0.7,  metalness: 0,    cost: 4 },
  "mangrove-timber": { id: "mangrove-timber",   name: "Mangrove timber",    kind: "timber",      color: "#6d4a2e", roughness: 0.75, metalness: 0,    cost: 3 },
  bronze:            { id: "bronze",            name: "Bronze",             kind: "metal",       color: "#9c6b30", roughness: 0.45, metalness: 0.85, cost: 8 },
  copper:            { id: "copper",            name: "Copper",             kind: "metal",       color: "#4f9a86", roughness: 0.5,  metalness: 0.7,  cost: 7 },
  "living-rock":     { id: "living-rock",       name: "Living rock",        kind: "living-rock", color: "#7a6a58", roughness: 0.96, metalness: 0,    cost: 6 },
};

export const MATERIAL_IDS = Object.keys(MATERIALS) as MaterialId[];
export const getMaterial = (id: MaterialId): MaterialDef => MATERIALS[id];
