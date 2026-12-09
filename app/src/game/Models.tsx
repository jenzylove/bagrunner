"use client";

// Hero models made in Blender (scripts in the launch folder), loaded as Draco compressed glTF.
import { RoundedBox, useAnimations, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Lane } from "@/pack/types";
import { speedAt } from "./run";
import type { Runtime } from "./runtime";

const DRACO = "/draco/";
export const MODELS = ["/models/runner-xbot.glb", "/models/gate_arch.glb", "/models/sell_bridge.glb", "/models/coin.glb"];
export const preloadModels = () => MODELS.forEach((m) => useGLTF.preload(m, DRACO));

type RtRef = React.MutableRefObject<Runtime | null>;

/**
 * The runner: a rigged, motion captured mannequin (X Bot from Mixamo, as shipped in the three.js examples),
 * finished in gloss black with gold joints, carrying a dark pack with a gold seam that grows and shrinks
 * with the bag's value.
 */
export function RunnerModel({ rt }: { rt: RtRef }) {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const bag = useRef<THREE.Group>(null);
  const { scene, animations } = useGLTF("/models/runner-xbot.glb", DRACO);
  const { actions } = useAnimations(animations, group);
  const mode = useRef<"run" | "hop" | "caught" | "won">("run");
  const hopT = useRef(0);
  const fall = useRef(0);
  const fit = useMemo(() => {
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const src = m.material as THREE.MeshStandardMaterial;
      const joints = src.name.includes("Joints");
      m.material = new THREE.MeshStandardMaterial({
        name: src.name,
        color: joints ? "#c9962e" : "#0d0f14",
        metalness: joints ? 0.9 : 0.55,
        roughness: joints ? 0.28 : 0.22,
        emissive: joints ? "#ff9d1a" : "#000000",
        emissiveIntensity: joints ? 0.35 : 0,
        envMapIntensity: 1.4,
      });
      m.castShadow = false;
      m.frustumCulled = false;
    });
    const box = new THREE.Box3().setFromObject(scene);
    const h = box.max.y - box.min.y || 1;
    return { scale: 2.1 / h };
  }, [scene]);
  useEffect(() => {
    actions.run?.reset().play();
    actions.agree?.setLoop(THREE.LoopOnce, 1);
    if (actions.agree) actions.agree.clampWhenFinished = true;
  }, [actions]);
  const to = (name: string, fade: number) => {
    for (const k of Object.keys(actions)) if (k !== name) actions[k]?.fadeOut(fade);
    actions[name]?.reset().fadeIn(fade).play();
  };
  useFrame((_, rawDt) => {
    const r = rt.current;
    const run = actions.run;
    if (!r || !run) return;
    if (r.paused) {
      run.timeScale = 0;
      return;
    }
    const dt = Math.min(rawDt, 0.05);
    const moving = r.status === "running" || r.status === "intro";
    run.timeScale = r.status === "brief" ? 0.85 : moving ? (speedAt(r.tau) / 16) * 1.05 * (r.status === "running" ? r.timeScale : 1) : 0.6;
    if (r.status === "caught" && mode.current !== "caught") {
      mode.current = "caught";
      to("sad_pose", 0.35);
    } else if (r.status === "finished" && mode.current !== "won") {
      mode.current = "won";
      to("agree", 0.4);
    } else if (r.status === "running" && mode.current === "run" && r.fx.stumble > 0.45) {
      mode.current = "hop";
      hopT.current = 0;
    } else if ((r.status === "brief" || r.status === "intro") && (mode.current === "caught" || mode.current === "won")) {
      mode.current = "run";
      to("run", 0.2);
    }
    // a hazard hit: a stumble that pitches the body forward and back, the legs keep running
    if (mode.current === "hop") {
      hopT.current += dt;
      if (hopT.current > 0.5) mode.current = "run";
    }
    const k = mode.current === "hop" ? Math.sin((hopT.current / 0.5) * Math.PI) : 0;
    fall.current += ((mode.current === "caught" ? 1 : 0) - fall.current) * 0.06;
    if (body.current) {
      body.current.rotation.x = k * 0.35 + fall.current * 0.5;
      body.current.position.y = k * 0.25 - fall.current * 0.35;
    }
    // the pack follows the money
    if (bag.current) {
      const target = r.pack.bag.startUsd > 0 ? Math.min(1.6, Math.max(0.6, Math.sqrt((r.frame?.usd ?? r.pack.bag.startUsd) / r.pack.bag.startUsd))) : 1;
      bag.current.scale.setScalar(bag.current.scale.x + (target - bag.current.scale.x) * 0.1);
    }
  });
  return (
    <group ref={group}>
      <group ref={body}>
        {/* the model faces +Z; turn it to run into the screen (-Z) */}
        <group rotation-y={Math.PI} scale={fit.scale}>
          <primitive object={scene} />
        </group>
        <group ref={bag} position={[0, 1.22, 0.24]}>
          <RoundedBox args={[0.42, 0.52, 0.22]} radius={0.06} smoothness={3}>
            <meshStandardMaterial color="#101217" metalness={0.6} roughness={0.25} envMapIntensity={1.4} />
          </RoundedBox>
          <mesh position={[0, 0.06, 0.115]}>
            <planeGeometry args={[0.36, 0.035]} />
            <meshBasicMaterial color={new THREE.Color("#ffc23a").multiplyScalar(2)} toneMapped={false} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/** One gate arch per lane, its glow tinted to the lane colour. */
export function GateArchModel({ color }: { color: string }) {
  const { scene } = useGLTF("/models/gate_arch.glb", DRACO);
  const curtain = useMemo(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const c = document.createElement("canvas");
    c.width = 4;
    c.height = 128;
    const g = c.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(0.7, "rgba(255,255,255,0.35)");
    grad.addColorStop(1, "rgba(255,255,255,1)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 128);
    return { w: (box.max.x - box.min.x) * 0.74, h: (box.max.y - box.min.y) * 0.86, y0: box.min.y, map: new THREE.CanvasTexture(c) };
  }, [scene]);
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
          copy.emissiveIntensity = 1.5;
          copy.toneMapped = false;
        } else {
          // brushed gunmetal that catches the city light, so the arch reads as a structure, not a neon outline
          copy.color = new THREE.Color(copy.name === "GateTrim" ? "#3a3f4a" : "#262a33");
          copy.metalness = 0.9;
          copy.roughness = 0.28;
          copy.envMapIntensity = 2.2;
        }
        return copy;
      });
      m.material = Array.isArray(m.material) ? mats : mats[0];
    });
    return c;
  }, [scene, color]);
  return (
    <>
      <primitive object={obj} />
      {/* a soft curtain of the lane's light, brightest at the road */}
      <mesh position={[0, curtain.y0 + curtain.h / 2, 0]}>
        <planeGeometry args={[curtain.w, curtain.h]} />
        <meshBasicMaterial map={curtain.map} color={new THREE.Color(color).multiplyScalar(1.2)} transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </>
  );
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
