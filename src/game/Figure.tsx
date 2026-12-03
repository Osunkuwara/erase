import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { useAnimations, useGLTF } from "@react-three/drei";
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { Material, Mesh, MeshStandardMaterial, Object3D } from "three";
import * as THREE from "three";

/** KayKit Adventurers "Rogue", CC0. Weapons stripped; Idle / walk / run / jump kept. */
const URL = "/models/figure.glb";
const SKIN_PART = /head|arm/i;

export type FigurePose = {
  moving: boolean;
  run: boolean;
  air: boolean;
};

type FigureProps = {
  pose: RefObject<FigurePose>;
  skin: string;
  cloth: string;
};

type Painted = { mesh: Mesh; kind: "skin" | "cloth" };

export function Figure({ pose, skin, cloth }: FigureProps) {
  const { scene, animations } = useGLTF(URL);
  const model = useMemo(() => cloneSkeleton(scene) as Object3D, [scene]);
  const { actions } = useAnimations(animations, model);
  const parts = useRef<Painted[]>([]);
  const clip = useRef("Idle");

  useLayoutEffect(() => {
    const painted: Painted[] = [];
    model.traverse((obj) => {
      const mesh = obj as Mesh;
      if (!mesh.isMesh) return;
      const source = mesh.material as Material;
      const mat = source.clone() as MeshStandardMaterial;
      mat.metalness = 0;
      mat.roughness = /head|arm/i.test(mesh.name) ? 0.68 : 0.86;
      mesh.material = mat;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      painted.push({ mesh, kind: SKIN_PART.test(mesh.name) ? "skin" : "cloth" });
    });
    parts.current = painted;
    return () => {
      for (const part of painted) {
        const mat = part.mesh.material as Material;
        mat.dispose();
      }
    };
  }, [model]);

  useLayoutEffect(() => {
    const skinColor = new THREE.Color(skin).lerp(new THREE.Color("#ffffff"), 0.48);
    const clothColor = new THREE.Color(cloth).lerp(new THREE.Color("#ffffff"), 0.36);
    for (const part of parts.current) {
      const mat = part.mesh.material as MeshStandardMaterial;
      mat.color.copy(part.kind === "skin" ? skinColor : clothColor);
    }
  }, [skin, cloth, model]);

  useLayoutEffect(() => {
    actions.Idle?.reset().fadeIn(0.15).play();
  }, [actions]);

  useFrame(() => {
    const next = pose.current?.air
      ? "Jump_Idle"
      : pose.current?.moving
        ? pose.current.run
          ? "Running_A"
          : "Walking_A"
        : "Idle";
    if (next === clip.current) return;
    const prev = actions[clip.current];
    const action = actions[next];
    if (!action) return;
    action.enabled = true;
    action.reset().fadeIn(0.16).play();
    prev?.fadeOut(0.16);
    clip.current = next;
  });

  return <primitive object={model} position={[0, -0.71, 0]} scale={1.12} />;
}

useGLTF.preload(URL);
