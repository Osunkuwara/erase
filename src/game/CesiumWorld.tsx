import { useEffect, useRef } from "react";
import { readMove } from "@/game/input";
import { useGameStore } from "@/game/store";

type CesiumWorldProps = {
  onReady: () => void;
};

/** Walk start on the globe. Not a place from the novels. */
const START_LON = 28.04;
const START_LAT = -26.2;

/**
 * Cesium world layer. Uses the evaluation token shipped with Cesium, or
 * `VITE_CESIUM_ION_TOKEN` when that is set, for Cesium World Terrain.
 */
export default function CesiumWorld({ onReady }: CesiumWorldProps) {
  const host = useRef<HTMLDivElement>(null);
  const ready = useRef(onReady);
  ready.current = onReady;

  useEffect(() => {
    const el = host.current;
    if (!el) return;

    let dead = false;
    let frame = 0;
    let last = performance.now();
    const place = { lon: START_LON, lat: START_LAT, hop: 0, vy: 0, ground: 0 };
    const heading = { v: 0 };
    const camYaw = { v: 0 };
    const pitch = { v: -0.85 };
    const lookPointer = { v: null as number | null };
    let viewer: import("cesium").Viewer | undefined;

    const onDown = (event: PointerEvent) => {
      if (useGameStore.getState().archiveOpen) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-ui]")) return;
      if (event.pointerType === "mouse" && event.button !== 0 && event.button !== 2) return;
      lookPointer.v = event.pointerId;
    };
    const onMove = (event: PointerEvent) => {
      if (lookPointer.v !== event.pointerId) return;
      if (event.movementX === 0 && event.movementY === 0) return;
      const first = useGameStore.getState().cameraMode === "first";
      const sens = first ? 0.0026 : 0.0034;
      camYaw.v -= event.movementX * sens;
      const max = first ? 0.6 : 0.15;
      const min = first ? -1.2 : -1.05;
      pitch.v = Math.max(min, Math.min(max, pitch.v - event.movementY * sens));
    };
    const onUp = (event: PointerEvent) => {
      if (lookPointer.v !== event.pointerId) return;
      lookPointer.v = null;
    };

    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);

    void (async () => {
      const Cesium = await import("cesium");
      await import("cesium/Build/Cesium/Widgets/widgets.css");
      if (dead || !host.current) return;

      const token = import.meta.env.VITE_CESIUM_ION_TOKEN;
      if (token) Cesium.Ion.defaultAccessToken = token;

      viewer = new Cesium.Viewer(host.current, {
        animation: false,
        timeline: false,
        baseLayerPicker: false,
        geocoder: false,
        homeButton: false,
        sceneModePicker: false,
        navigationHelpButton: false,
        fullscreenButton: false,
        infoBox: false,
        selectionIndicator: false,
        baseLayer: Cesium.ImageryLayer.fromWorldImagery({}),
        terrain: Cesium.Terrain.fromWorldTerrain(),
        skyAtmosphere: new Cesium.SkyAtmosphere(),
      });

      const globeViewer = viewer;
      globeViewer.scene.globe.depthTestAgainstTerrain = true;
      globeViewer.scene.screenSpaceCameraController.enableInputs = false;
      globeViewer.clock.shouldAnimate = false;

      const position = new Cesium.CallbackPositionProperty(() => {
        return Cesium.Cartesian3.fromDegrees(place.lon, place.lat, place.ground + place.hop);
      }, false);
      const orientation = new Cesium.CallbackProperty(() => {
        const origin = Cesium.Cartesian3.fromDegrees(place.lon, place.lat, place.ground + place.hop);
        return Cesium.Transforms.headingPitchRollQuaternion(
          origin,
          new Cesium.HeadingPitchRoll(heading.v, 0, 0),
        );
      }, false);

      const figure = globeViewer.entities.add({
        name: "Walker",
        position,
        orientation,
        model: {
          uri: "/models/figure.glb",
          scale: 1,
          minimumPixelSize: 64,
          heightReference: Cesium.HeightReference.NONE,
        },
        point: {
          pixelSize: 10,
          color: Cesium.Color.fromCssColorString("#c4783a"),
          outlineColor: Cesium.Color.fromCssColorString("#1a1410"),
          outlineWidth: 2,
        },
      });

      const tick = (now: number) => {
        if (dead || !viewer) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const input = readMove();
        const first = useGameStore.getState().cameraMode === "first";
        const basis = first ? camYaw.v : camYaw.v;
        const speed = (input.run ? 16 : 8) * dt;
        const north = input.z * Math.cos(basis) - input.x * Math.sin(basis);
        const east = input.z * Math.sin(basis) + input.x * Math.cos(basis);
        const latRad = Cesium.Math.toRadians(place.lat);
        place.lat += (north * speed) / 111320;
        place.lon += (east * speed) / (111320 * Math.max(0.2, Math.cos(latRad)));

        const moving = input.x * input.x + input.z * input.z > 0.0001;
        if (first) heading.v = camYaw.v;
        else if (moving) {
          const aim = Math.atan2(east, north);
          heading.v += Math.atan2(Math.sin(aim - heading.v), Math.cos(aim - heading.v)) * Math.min(1, dt * 8);
        } else {
          camYaw.v += Math.atan2(Math.sin(heading.v - camYaw.v), Math.cos(heading.v - camYaw.v)) * Math.min(1, dt * 4);
        }

        const carto = Cesium.Cartographic.fromDegrees(place.lon, place.lat);
        const sampled = globeViewer.scene.globe.getHeight(carto);
        if (sampled !== undefined) place.ground = sampled;

        if (input.jump && place.hop <= 0.02 && place.vy <= 0) place.vy = 5.2;
        place.vy -= 16 * dt;
        place.hop += place.vy * dt;
        if (place.hop <= 0) {
          place.hop = 0;
          place.vy = 0;
        }

        const eye = place.ground + place.hop + (first ? 1.65 : 1.1);
        if (first) {
          globeViewer.camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
          globeViewer.camera.setView({
            destination: Cesium.Cartesian3.fromDegrees(place.lon, place.lat, eye),
            orientation: { heading: camYaw.v, pitch: pitch.v, roll: 0 },
          });
          figure.show = false;
        } else {
          figure.show = true;
          const range = 7;
          const backLat = place.lat - (Math.cos(camYaw.v) * range) / 111320;
          const backLon =
            place.lon -
            (Math.sin(camYaw.v) * range) / (111320 * Math.max(0.2, Math.cos(latRad)));
          globeViewer.camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
          globeViewer.camera.setView({
            destination: Cesium.Cartesian3.fromDegrees(backLon, backLat, eye + 2.4),
            orientation: { heading: camYaw.v, pitch: pitch.v, roll: 0 },
          });
        }

        frame = requestAnimationFrame(tick);
      };

      ready.current();
      frame = requestAnimationFrame(tick);
    })().catch((error) => {
      console.error(error);
    });

    return () => {
      dead = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      viewer?.destroy();
    };
  }, []);

  return <div ref={host} className="cesium-world absolute inset-0" />;
}
