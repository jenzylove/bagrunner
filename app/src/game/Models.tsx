"use client";

// Hero models made in Blender (scripts in the launch folder), loaded as Draco compressed glTF.
import { useAnimations, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Lane } from "@/pack/types";
import { speedAt } from "./run";
import type { Runtime } from "./runtime";

const DRACO = "/draco/";
export const MODELS = ["/models/runner.glb", "/models/dump.glb", "/models/gate_arch.glb", "/models/sell_bridge.glb", "/models/coin.glb"];
export const preloadModels = () => MODELS.forEach((m) => useGLTF.preload(m, DRACO));

type RtRef = React.MutableRefObject<Runtime | null>;

/** The courier: plays "Run" at a rate that follows the run speed, "Stumble" when it hits a red candle. */
export function RunnerModel({ rt }: { rt: RtRef }) {
  const group = useRef<THREE.Group>(null);
  const { scene, animations } = useGLTF("/models/runner.glb", DRACO);
  const { actions } = useAnimations(animations, group);
  const stumbling = useRef(false);
  useEffect(() => {
    const run = actions.Run;
    run?.reset().play();
    const st = actions.Stumble;
    if (st) {
      st.setLoop(THREE.LoopOnce, 1);
      st.clampWhenFinished = false;
    }
  }, [actions]);
  useFrame(() => {
    const r = rt.current;
    const run = actions.Run;
    if (!r || !run) return;
    const moving = r.status === "running" || r.status === "intro" || r.status === "finished";
    run.timeScale = r.status === "brief" ? 0.55 : moving ? (speedAt(r.tau) / 16) * 1.05 * (r.status === "running" ? r.timeScale : 1) : 0;
    const st = actions.Stumble;
    if (st && r.fx.stumble > 0.45 && !stumbling.current) {
      stumbling.current = true;
      st.reset().fadeIn(0.05).play();
      run.fadeOut(0.05);
      setTimeout(() => {
        st.fadeOut(0.12);
        run.reset().fadeIn(0.12).play();
        stumbling.current = false;
      }, 450);
    }
  });
  return <primitive ref={group} object={scene} />;
}

/** The Dump: "Stomp" while it chases, "Grab" when it catches you. Faces -Z, the way the run goes. */
export function DumpModel({ rt }: { rt: RtRef }) {
  const group = useRef<THREE.Group>(null);
  const { scene, animations } = useGLTF("/models/dump.glb", DRACO);
  const { actions } = useAnimations(animations, group);
  const grabbed = useRef(false);
  useEffect(() => {
    actions.Stomp?.reset().play();
    if (actions.Grab) {
      actions.Grab.setLoop(THREE.LoopOnce, 1);
      actions.Grab.clampWhenFinished = true;
    }
  }, [actions]);
  useFrame(() => {
    const r = rt.current;
    if (!r) return;
    if (r.status === "caught" && !grabbed.current) {
      grabbed.current = true;
      actions.Stomp?.fadeOut(0.15);
      actions.Grab?.reset().fadeIn(0.15).play();
    }
    if (r.status !== "caught" && grabbed.current) {
      grabbed.current = false;
      actions.Grab?.fadeOut(0.2);
      actions.Stomp?.reset().fadeIn(0.2).play();
    }
    if (actions.Stomp) actions.Stomp.timeScale = r.status === "running" ? 0.9 + Math.max(0, 1 - r.frame.gap / 30) * 0.6 : 0.8;
  });
  return <primitive ref={group} object={scene} />;
}

/** One gate arch per lane, its glow tinted to the lane colour. */
export function GateArchModel({ color }: { color: string }) {
  const { scene } = useGLTF("/models/gate_arch.glb", DRACO);
  const obj = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((mat) => {
        const copy = (mat as THREE.MeshStandardMaterial).clone();
        if (copy.name === "LaneGlow") {
          copy.emissive = new THREE.Color(color);
          copy.color = new THREE.Color(color);
          copy.emissiveIntensity = 2.2;
          copy.toneMapped = false;
        }
        return copy;
      });
      m.material = Array.isArray(m.material) ? mats : mats[0];
    });
    return c;
  }, [scene, color]);
  return <primitive object={obj} />;
}

/** The SELL bridge for Liquidity Sonar: solid, or crumbling with its chunks dropping away. */
export function SellBridgeModel({ crumbling, rt, gateDist }: { crumbling: boolean; rt: RtRef; gateDist: number }) {
  const { scene } = useGLTF("/models/sell_bridge.glb", DRACO);
  const obj = useMemo(() => scene.clone(true), [scene]);
  const chunks = useMemo(() => {
    const crumble = obj.getObjectByName("crumbling");
    return crumble ? crumble.children.map((c, k) => ({ o: c, y: c.position.y, seed: ((k * 7919) % 97) / 97 })) : [];
  }, [obj]);
  useEffect(() => {
    const solid = obj.getObjectByName("solid");
    const crumble = obj.getObjectByName("crumbling");
    if (solid) solid.visible = !crumbling;
    if (crumble) crumble.visible = crumbling;
  }, [obj, crumbling]);
  useFrame((state) => {
    const r = rt.current;
    if (!r || !crumbling) return;
    const rel = gateDist - r.dist; // chunks start falling as the runner closes in
    const k = Math.max(0, 1 - rel / 40);
    chunks.forEach(({ o, y, seed }) => {
      o.position.y = y - k * k * (2 + seed * 6) + Math.sin(state.clock.elapsedTime * 20 + seed * 9) * 0.02 * (1 - k);
      o.rotation.x = k * seed * 1.2;
    });
  });
  return <primitive object={obj} />;
}

/** Geometry and material of the Blender coin, for instancing. */
export function useCoinMesh() {
  const { scene } = useGLTF("/models/coin.glb", DRACO);
  return useMemo(() => {
    const meshes: THREE.Mesh[] = [];
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
    });
    // merge into one geometry with groups, keep the materials
    const geos = meshes.map((m) => m.geometry.clone().applyMatrix4(m.matrixWorld));
    const mats = meshes.flatMap((m) => (Array.isArray(m.material) ? m.material : [m.material]));
    return { geometry: geos[0], material: mats[0], extra: geos.slice(1).map((g, i) => ({ geometry: g, material: mats[i + 1] ?? mats[0] })) };
  }, [scene]);
}

export const laneColor: Record<Lane, string> = { [-1]: "#ff3b5c", 0: "#cfd8ff", 1: "#39ff88" };
