import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CapsuleCollider, RigidBody, useBeforePhysicsStep, useRapier, type RapierRigidBody } from "@react-three/rapier";
import type { KinematicCharacterController } from "@dimforge/rapier3d-compat";
import type { Group } from "three";
import * as THREE from "three";
import { tryRecord } from "@/game/actions";
import { setHumLevel } from "@/game/audio";
import { clearProbe, publishProbe, writeProbe } from "@/game/controls-test";
import { MEMORY_ANCHOR, MEMORY_ID } from "@/game/content";
import { readMove } from "@/game/input";
import { HUM_SOURCES } from "@/game/layout";
import { dampAngle } from "@/game/math";
import {
  AIR_CONTROL,
  AUTOSTEP_HEIGHT,
  AUTOSTEP_MIN_WIDTH,
  CAPSULE_HALF,
  CAPSULE_RADIUS,
  COYOTE,
  FALL_MAX,
  GRAVITY,
  GROUND_STICK,
  JUMP_BUFFER,
  JUMP_SPEED,
  MAX_CLIMB_ANGLE,
  MAX_FRAME,
  MIN_SLIDE_ANGLE,
  NORMAL_NUDGE,
  PHYSICS_STEP,
  RUN,
  SKIN,
  SNAP,
  SPAWN_Y,
  WALK,
} from "@/game/physics";
import { Figure, type FigurePose } from "@/game/Figure";
import { CLOTHS, SKINS } from "@/game/palette";
import { useGameStore } from "@/game/store";

const INTERACT_RADIUS = 3.2;

type PlayerProps = {
  onReady: () => void;
};

export function Player({ onReady }: PlayerProps) {
  const body = useRef<RapierRigidBody>(null);
  const visual = useRef<Group>(null);
  const ctrl = useRef<KinematicCharacterController | null>(null);
  const { world } = useRapier();
  const move = useMemo(() => ({ x: 0, y: 0, z: 0 }), []);
  const desired = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);

  const bodyYaw = useRef(0);
  const camYaw = useRef(0);
  const pitch = useRef(0.32);
  const dragging = useRef(false);
  const lookPointer = useRef<number | null>(null);
  const coyote = useRef(COYOTE);
  const settling = useRef(true);
  const jumpBuffer = useRef(0);
  const jumpPrev = useRef(false);
  const interactPrev = useRef(false);
  const vy = useRef(0);
  const booted = useRef(false);
  const published = useRef(false);
  const nearRef = useRef(false);
  const modePrev = useRef(useGameStore.getState().cameraMode);
  const pose = useRef<FigurePose>({ moving: false, run: false, air: false });

  useEffect(() => {
    const controller = world.createCharacterController(SKIN);
    controller.enableSnapToGround(SNAP);
    controller.enableAutostep(AUTOSTEP_HEIGHT, AUTOSTEP_MIN_WIDTH, false);
    controller.setSlideEnabled(true);
    controller.setMaxSlopeClimbAngle(MAX_CLIMB_ANGLE);
    controller.setMinSlopeSlideAngle(MIN_SLIDE_ANGLE);
    controller.setNormalNudgeFactor(NORMAL_NUDGE);
    ctrl.current = controller;
    return () => {
      world.removeCharacterController(controller);
      ctrl.current = null;
      clearProbe();
    };
  }, [world]);

  useEffect(() => {
    onReady();
  }, [onReady]);

  useEffect(() => {
    const down = (event: PointerEvent) => {
      if (useGameStore.getState().archiveOpen) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-ui]")) return;
      if (event.pointerType === "mouse" && event.button !== 0 && event.button !== 2) return;
      lookPointer.current = event.pointerId;
    };
    const movePointer = (event: PointerEvent) => {
      if (lookPointer.current !== event.pointerId) return;
      if (event.movementX === 0 && event.movementY === 0) return;
      dragging.current = true;
      const mode = useGameStore.getState().cameraMode;
      const sens = mode === "first" ? 0.0026 : 0.0034;
      camYaw.current -= event.movementX * sens;
      const max = mode === "first" ? 1.15 : 0.9;
      const min = mode === "first" ? -1.05 : -0.15;
      pitch.current = Math.max(min, Math.min(max, pitch.current - event.movementY * sens));
    };
    const up = (event: PointerEvent) => {
      if (lookPointer.current !== event.pointerId) return;
      lookPointer.current = null;
      dragging.current = false;
    };
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", movePointer);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", movePointer);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);

  useBeforePhysicsStep(() => {
    const rb = body.current;
    const controller = ctrl.current;
    if (!rb || !controller) return;
    const collider = rb.collider(0);
    if (!collider) return;

    const h = PHYSICS_STEP;
    const input = readMove();
    const speed = input.run ? RUN : WALK;
    const basis = camYaw.current;
    const fx = -Math.sin(basis);
    const fz = -Math.cos(basis);
    const rx = Math.cos(basis);
    const rz = -Math.sin(basis);
    let wx = fx * input.z + rx * input.x;
    let wz = fz * input.z + rz * input.x;
    const moving = wx * wx + wz * wz > 0.0001;
    if (moving) {
      const inv = 1 / Math.hypot(wx, wz);
      wx *= inv;
      wz *= inv;
    }

    if (input.jump && !jumpPrev.current) jumpBuffer.current = JUMP_BUFFER;
    jumpPrev.current = input.jump;
    jumpBuffer.current = Math.max(0, jumpBuffer.current - h);

    const wasGrounded = controller.computedGrounded();
    if (wasGrounded) {
      settling.current = false;
      coyote.current = COYOTE;
    } else {
      coyote.current = Math.max(0, coyote.current - h);
    }

    let launched = false;
    if (
      jumpBuffer.current > 0 &&
      (wasGrounded || coyote.current > 0 || settling.current) &&
      vy.current <= 0.25
    ) {
      vy.current = JUMP_SPEED;
      jumpBuffer.current = 0;
      coyote.current = 0;
      launched = true;
    }

    vy.current -= GRAVITY * h;
    if (vy.current < FALL_MAX) vy.current = FALL_MAX;
    if (!launched && wasGrounded && vy.current < 0) vy.current = GROUND_STICK;

    // Snap stays on while walking and falling so the skin gap still counts as ground.
    // It stays off only while rising, which is what lets a jump clear a ledge.
    if (launched || vy.current > 0) controller.disableSnapToGround();
    else controller.enableSnapToGround(SNAP);

    const airborne = !wasGrounded && coyote.current <= 0 && !settling.current;
    const air = airborne ? AIR_CONTROL : 1;
    move.x = wx * speed * air * h;
    move.y = vy.current * h;
    move.z = wz * speed * air * h;
    controller.computeColliderMovement(collider, move);
    const corrected = controller.computedMovement();
    const cx = corrected.x;
    const cy = corrected.y;
    const cz = corrected.z;
    const p = rb.translation();
    const ny = p.y + cy;
    rb.setNextKinematicTranslation({ x: p.x + cx, y: ny, z: p.z + cz });
    const nowGrounded = controller.computedGrounded();
    if (nowGrounded && vy.current < 0) vy.current = GROUND_STICK;
  });

  useFrame((state, delta) => {
    const dt = Math.min(delta, MAX_FRAME);
    const rb = body.current;
    if (!rb) return;
    const p = rb.translation();
    const nx = p.x;
    const ny = p.y;
    const nz = p.z;

    const store = useGameStore.getState();
    if (store.cameraMode !== modePrev.current) {
      if (store.cameraMode === "first") {
        camYaw.current = bodyYaw.current;
        pitch.current = 0;
      }
      modePrev.current = store.cameraMode;
    }

    const input = readMove();
    const speed = input.run ? RUN : WALK;
    const basis = camYaw.current;
    const fx = -Math.sin(basis);
    const fz = -Math.cos(basis);
    const rx = Math.cos(basis);
    const rz = -Math.sin(basis);
    let wx = fx * input.z + rx * input.x;
    let wz = fz * input.z + rz * input.x;
    const moving = wx * wx + wz * wz > 0.0001;
    if (moving) {
      const inv = 1 / Math.hypot(wx, wz);
      wx *= inv;
      wz *= inv;
    }

    if (store.cameraMode === "first") {
      bodyYaw.current = camYaw.current;
    } else if (moving) {
      bodyYaw.current = dampAngle(bodyYaw.current, Math.atan2(-wx, -wz), 12, dt);
    }

    if (store.cameraMode === "third" && !dragging.current && !moving) {
      camYaw.current = dampAngle(camYaw.current, bodyYaw.current, 6, dt);
      pitch.current += (0.32 - pitch.current) * (1 - Math.exp(-3 * dt));
    }

    if (visual.current) {
      visual.current.rotation.y = bodyYaw.current + Math.PI;
      visual.current.visible = store.cameraMode !== "first";
    }

    const grounded = ctrl.current?.computedGrounded() ?? true;
    pose.current.moving = moving;
    pose.current.run = input.run;
    pose.current.air = !grounded && !settling.current;

    if (store.cameraMode === "first") {
      const c = Math.cos(pitch.current);
      const s = Math.sin(pitch.current);
      const eyeY = ny + 0.62;
      const ffx = -Math.sin(camYaw.current);
      const ffz = -Math.cos(camYaw.current);
      desired.set(nx, eyeY, nz);
      look.set(nx + ffx * c, eyeY + s, nz + ffz * c);
    } else {
      const back = 6.1 * Math.cos(pitch.current);
      const height = 1.15 + 6.1 * Math.sin(pitch.current);
      const cfx = -Math.sin(camYaw.current);
      const cfz = -Math.cos(camYaw.current);
      desired.set(nx - cfx * back, ny + height, nz - cfz * back);
      look.set(nx, ny + 0.7, nz);
    }

    const cam = state.camera;
    if (!booted.current) {
      cam.position.copy(desired);
      booted.current = true;
    } else {
      cam.position.lerp(desired, 1 - Math.exp(-8 * dt));
    }
    cam.lookAt(look);

    const dx = nx - MEMORY_ANCHOR.x;
    const dz = nz - MEMORY_ANCHOR.z;
    const near = dx * dx + dz * dz < INTERACT_RADIUS * INTERACT_RADIUS;
    if (near !== nearRef.current) {
      nearRef.current = near;
      useGameStore.getState().setNearMemory(near);
    }
    if (input.interact && !interactPrev.current && near) tryRecord(MEMORY_ID);
    interactPrev.current = input.interact;

    let nearest = Infinity;
    for (const source of HUM_SOURCES) {
      const dist = Math.hypot(nx - source.x, nz - source.z);
      if (dist < nearest) nearest = dist;
    }
    setHumLevel(Math.max(0.005, 0.048 - nearest * 0.0035), useGameStore.getState().muted);

    if (!published.current) {
      publishProbe();
      published.current = true;
    }
    writeProbe(bodyYaw.current, moving ? speed : 0, nx, ny, nz, near);
  });

  const avatar = useGameStore((s) => s.avatar);
  const skin = SKINS[avatar.skin];
  const cloth = CLOTHS[avatar.cloth];

  return (
    <RigidBody
      ref={body}
      type="kinematicPosition"
      colliders={false}
      position={[0, SPAWN_Y, 9]}
      enabledRotations={[false, false, false]}
    >
      <CapsuleCollider args={[CAPSULE_HALF, CAPSULE_RADIUS]} />
      <group ref={visual}>
        <Figure pose={pose} skin={skin} cloth={cloth} />
      </group>
    </RigidBody>
  );
}
