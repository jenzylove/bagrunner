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
export const MODELS = ["/models/runner-rig.glb", "/models/gate_arch.glb", "/models/sell_bridge.glb", "/models/coin.glb"];
export const preloadModels = () => MODELS.forEach((m) => useGLTF.preload(m, DRACO));

type RtRef = React.MutableRefObject<Runtime | null>;

/**
 * The runner: a rigged, animated CC0 character (RobotExpressive by Quaternius, recoloured to our palette)
 * with a glowing gold bag on its back that grows and shrinks with the bag's value.
 */
export function RunnerModel({ rt }: { rt: RtRef }) {
  const group = useRef<THREE.Group>(null);
  const bagMesh = useRef<THREE.Mesh>(null);
  const { scene, animations } = useGLTF("/models/runner-rig.glb", DRACO);
  const { actions } = useAnimations(animations, group);
  const mode = useRef<"run" | "hop" | "caught" | "won">("run");
  // recolour once: body cool white, joints dark navy, visor black
  const fit = useMemo(() => {
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = (m.material as THREE.MeshStandardMaterial).clone();
      if (mat.name === "Main") mat.color.set("#e6eaf4");
      if (mat.name === "Grey") mat.color.set("#262d42");
      mat.metalness = 0.15;
      mat.roughness = 0.55;
      m.material = mat;
      m.castShadow = false;
    });
    const box = new THREE.Box3().setFromObject(scene);
    const h = box.max.y - box.min.y || 1;
    return { scale: 1.95 / h, torso: scene.getObjectByName("Torso") as THREE.Object3D | undefined };
  }, [scene]);
  useEffect(() => {
    actions.Running?.reset().play();
    for (const k of ["Jump", "Death", "ThumbsUp"]) {
      const a = actions[k];
      if (a) {
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
      }
    }
  }, [actions]);
  const swap = (to: string, from = "Running", fade = 0.12) => {
    actions[from]?.fadeOut(fade);
    actions[to]?.reset().fadeIn(fade).play();
  };
  useFrame(() => {
    const r = rt.current;
    const run = actions.Running;
    if (!r || !run) return;
    const moving = r.status === "running" || r.status === "intro";
    run.timeScale = r.status === "brief" ? 0.7 : moving ? (speedAt(r.tau) / 16) * 0.9 * (r.status === "running" ? r.timeScale : 1) : 0.6;
    if (r.status === "caught" && mode.current !== "caught") {
      mode.current = "caught";
      swap("Death", mode.current === "caught" ? "Running" : "Running", 0.15);
    } else if (r.status === "finished" && mode.current !== "won") {
      mode.current = "won";
      swap("ThumbsUp", "Running", 0.3);
    } else if (r.status === "running" && mode.current === "run" && r.fx.stumble > 0.45) {
      // a hazard hit: a stumbling hop, then back to the run
      mode.current = "hop";
      swap("Jump", "Running", 0.06);
      setTimeout(() => {
        if (mode.current !== "hop") return;
        mode.current = "run";
        swap("Running", "Jump", 0.15);
      }, 520);
    } else if ((r.status === "brief" || r.status === "intro") && mode.current !== "run") {
      mode.current = "run";
      for (const k of ["Jump", "Death", "ThumbsUp"]) actions[k]?.fadeOut(0.1);
      actions.Running?.reset().fadeIn(0.1).play();
    }
    // the bag follows the money
    if (bagMesh.current) {
      const k = r.pack.bag.startUsd > 0 ? Math.min(1.7, Math.max(0.55, Math.sqrt((r.frame?.usd ?? r.pack.bag.startUsd) / r.pack.bag.startUsd))) : 1;
      bagMesh.current.scale.setScalar(bagMesh.current.scale.x + (k - bagMesh.current.scale.x) * 0.1);
    }
  });
  return (
    <group ref={group}>
      {/* the model faces +Z; turn it to run into the screen (-Z) */}
      <group rotation-y={Math.PI} scale={fit.scale}>
        <primitive object={scene} />
      </group>
      <mesh ref={bagMesh} position={[0, 1.25, 0.32]}>
        <boxGeometry args={[0.46, 0.5, 0.28]} />
        <meshStandardMaterial color="#ffc83d" emissive="#ff9d00" emissiveIntensity={0.9} roughness={0.35} />
      </mesh>
    </group>
  );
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
