"use client";

import { Text } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Bloom, ChromaticAberration, EffectComposer, Vignette } from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { priceBefore } from "@/pack/build";
import type { Lane } from "@/pack/types";
import { buzz } from "./audio";
import { DumpModel, GateArchModel, RunnerModel, SellBridgeModel, useCoinMesh } from "./Models";
import { currentX, LANE_WIDTH, laneX, switchProgress } from "./lanes";
import { distAt, momentum, realT, RUN_SECONDS, speedAt } from "./run";
import { heightAt, HEIGHT_PER_LN, nextGate, powerWindow, smoothLnAt, type Runtime, type Status } from "./runtime";

type RtRef = React.MutableRefObject<Runtime | null>;

export const FONT = "/fonts/bungee.woff";
const C = {
  bg: new THREE.Color("#07050f"),
  warn: new THREE.Color("#2b0612"),
  sell: "#ff3b5c",
  hold: "#cfd8ff",
  buy: "#39ff88",
  gold: "#ffc83d",
  dump: "#ff2a2a",
  cyan: "#22e4ff",
  magenta: "#ff2bd6",
};
const LANE_COLORS: Record<Lane, string> = { [-1]: C.sell, 0: C.hold, 1: C.buy };
const LANE_LABELS: Record<Lane, string> = { [-1]: "SELL", 0: "HOLD", 1: "BUY MORE" };
const glow = (hex: string, k = 2) => new THREE.Color(hex).multiplyScalar(k);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

// ---------------- driver: run logic, camera, fx ----------------

function Driver({ rt, onStatus }: { rt: RtRef; onStatus: (s: Status) => void }) {
  const { camera } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const look = useMemo(() => new THREE.Vector3(), []);
  const lastCoinSound = useRef(0);

  useFrame((state, rawDt) => {
    const r = rt.current;
    if (!r) return;
    const dt = Math.min(rawDt, 0.05);
    const now = performance.now();
    const p = r.pack;

    if (r.status === "intro") {
      r.introT += dt;
      if (r.introT >= 2.8) {
        r.status = "running";
        onStatus("running");
      }
    } else if (r.status === "running") {
      const ng = nextGate(r);
      const approach = ng >= 0 && r.gateTaus[ng] - r.tau < 0.7;
      if (r.teach === "pending" && powerWindow(r) >= 0 && r.gateTaus[ng] - r.tau < 4) r.teach = "active";
      if (r.teach === "active") r.timeScale += (0.3 - r.timeScale) * 0.2;
      else if (approach) r.timeScale += (0.5 - r.timeScale) * 0.25;
      else r.timeScale += (1 - r.timeScale) * 0.35;
      r.sound.duck(approach);
      r.tau += dt * r.timeScale;
      const before = r.frame.passed;
      const frames = r.step.advance(r.tau, r.timeline);
      if (frames.length) r.frame = frames[frames.length - 1];
      // the course: red candle walls hit, coins collected (resolved by the same stepper the server uses)
      for (const ev of r.step.drain()) {
        if (ev.item.kind === "candle") {
          r.itemState.set(ev.item.id, ev.taken ? "hit" : "missed");
          if (ev.taken) {
            r.sound.thud();
            buzz(70);
            r.fx.shake = Math.max(r.fx.shake, 0.9);
            r.fx.flash = 0.7;
            r.fx.flashRight = false;
            r.fx.stumble = 0.5;
          }
        } else if (ev.taken) {
          r.itemState.set(ev.item.id, "got");
          if (now - lastCoinSound.current > 60) {
            lastCoinSound.current = now;
            r.sound.coin();
          }
        }
      }
      const gateLanes = r.step.lanes();
      for (let i = before; i < r.frame.passed; i++) {
        const lane = gateLanes[i];
        const right = lane === p.gates[i].best;
        r.events.push({ i, lane, right, at: r.tau });
        r.timeScale = 1; // snap back to full speed on the hit
        r.fx.flash = 1;
        r.fx.flashRight = right;
        if (right) {
          r.sound.right();
          buzz(35);
          r.fx.fov = 76;
          for (let k = 0; k < 10; k++) r.coins.push({ d: r.dist + 6 + k * 2.2, lane: r.lane.lane, alive: true, born: r.tau });
        } else {
          r.sound.wrong();
          buzz([90, 50, 90]);
          r.fx.shake = 1.2;
        }
      }
      const caught = r.step.caughtAt();
      if (caught !== null) {
        r.status = "caught";
        r.endT = 0;
        r.sound.caught();
        buzz([200, 80, 300]);
        r.fx.shake = 2;
        onStatus("caught");
      } else if (r.tau >= RUN_SECONDS) {
        r.status = "finished";
        r.endT = 0;
        r.sound.finish();
        onStatus("finished");
      }
      r.mom += (momentum(p, r.tau) - r.mom) * 0.04;
      // signals before each gate: the sky shifts, drums build, the Dump roars
      const gi = nextGate(r);
      const s = gi >= 0 ? clamp01(1 - (r.gateTaus[gi] - r.tau) / 4.5) : 0;
      r.fx.signal = s;
      r.sound.signal = s;
      if (gi >= 0 && s > 0.05 && !r.roared.has(gi)) {
        r.roared.add(gi);
        r.sound.roar();
        r.fx.shake = Math.max(r.fx.shake, 0.35);
      }
      r.sound.intensity = clamp01(1 - r.frame.gap / 30);
      // each Dump footstep shakes the camera a little once it is close
      const stomp = Math.sin(state.clock.elapsedTime * Math.PI * 2 * 1.05);
      if (r.frame.gap < 14 && stomp > 0.97) r.fx.shake = Math.max(r.fx.shake, 0.25 + clamp01(1 - r.frame.gap / 14) * 0.5);
      r.coinsCollected = r.frame.coins;
      r.fx.stumble = Math.max(0, r.fx.stumble - dt);
      // burst coins from a right call fly into the bag (visual only)
      r.coins = r.coins.filter((c) => c.d > r.dist - 4);
      for (const c of r.coins) if (c.alive && c.d <= r.dist + 0.6) c.alive = false;
    } else if (r.status === "caught" || r.status === "finished") {
      r.endT += dt;
      if (r.status === "finished") r.tau += dt * Math.max(0, 1 - r.endT / 1.5) * 0.6;
    }

    if (r.status === "brief") r.idle += dt * 7; // the title glide
    r.dist = r.status === "brief" ? r.idle : distAt(r.tau);
    r.hNow = r.status === "brief" ? 0 : HEIGHT_PER_LN * (smoothLnAt(r, realT(p, r.tau)) - Math.log(r.p0));

    // ---------- camera ----------
    const x = currentX(r.lane, now);
    const h = r.hNow;
    const ahead = heightAt(r, r.dist + 10) - h;
    // higher and further back: the runner sits in the lower third with the road ahead in view
    const runPos = new THREE.Vector3(x * 0.5, h + 4.8, 9.8);
    const runLook = new THREE.Vector3(x * 0.3, h + 0.6 + ahead * 0.5, -16);
    if (r.status === "brief") {
      // a slow glide down the calm road
      const a = state.clock.elapsedTime * 0.2;
      cam.position.set(Math.sin(a) * 1.2, 5.2 + Math.sin(a * 0.7) * 0.3, 11);
      look.set(Math.sin(a * 0.8) * 0.6, 1.2, -30);
    } else if (r.status === "intro") {
      const t = smooth(r.introT / 2.6);
      const front = new THREE.Vector3(0.8, h + 1.6, -6.5);
      const frontLook = new THREE.Vector3(0, h + 4.5, 16);
      cam.position.lerpVectors(front, runPos, t);
      look.lerpVectors(frontLook, runLook, t);
    } else if (r.status === "caught") {
      const t = smooth(r.endT / 1.2);
      cam.position.lerpVectors(runPos, new THREE.Vector3(x + 2.5, h + 1.4, -5.5), t);
      look.lerpVectors(runLook, new THREE.Vector3(x, h + 3.5, 6), t);
    } else {
      cam.position.copy(runPos);
      look.copy(runLook);
      if (r.status === "finished") {
        const t = smooth(r.endT / 2);
        cam.position.y += t * 5;
        cam.position.z += t * 4;
      }
    }
    if (r.fx.shake > 0) {
      const k = r.fx.shake * 0.22;
      cam.position.x += (Math.random() - 0.5) * k;
      cam.position.y += (Math.random() - 0.5) * k;
      r.fx.shake = Math.max(0, r.fx.shake - dt * 2.2);
    }
    cam.lookAt(look);
    // tilt into a lane switch
    if (r.status === "running" && switchProgress(r.lane, now) < 1) cam.rotation.z += (laneX(r.lane.lane) - x) * 0.025;
    const baseFov = 62 + (r.tau / RUN_SECONDS) * 8;
    r.fx.fov += (baseFov - r.fx.fov) * 0.06;
    cam.fov = r.fx.fov;
    cam.updateProjectionMatrix();
    r.fx.flash = Math.max(0, r.fx.flash - dt * 2.5);
  });
  return null;
}

// ---------------- sky and fog ----------------

const SKY_TOP = new THREE.Color("#04050c");
const SKY_LOW = new THREE.Color("#0c1226");
const TINT_UP = new THREE.Color("#0c2418"); // a faint green wash while the price rises
const TINT_DOWN = new THREE.Color("#2a0a0a"); // red smoke while it dumps

function skyTexture() {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 256;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(1, "#4a4a4a");
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function Sky({ rt }: { rt: RtRef }) {
  const { scene } = useThree();
  const dome = useRef<THREE.Mesh>(null);
  const moon = useRef<THREE.Mesh>(null);
  const tex = useMemo(() => skyTexture(), []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }), [tex]);
  const haze = useMemo(() => new THREE.Color(), []);
  const tint = useMemo(() => new THREE.Color(), []);
  const mood = useRef(0); // -1 dumping .. +1 rising, smoothed
  useEffect(() => {
    scene.background = SKY_LOW.clone();
    scene.fog = new THREE.Fog(SKY_LOW.clone(), 30, 175);
  }, [scene]);
  useFrame(() => {
    const r = rt.current;
    if (!r) return;
    if (!(scene.background instanceof THREE.Color)) scene.background = SKY_LOW.clone();
    if (!(scene.fog instanceof THREE.Fog)) scene.fog = new THREE.Fog(SKY_LOW.clone(), 30, 175);
    // the sky follows the market: recent momentum (past only), plus the Dump closing in and the catch
    const target = r.status === "brief" ? 0 : Math.max(-1, Math.min(1, r.mom * 8));
    mood.current += (target - mood.current) * 0.02;
    const danger = Math.max(r.fx.signal * 0.35, r.status === "caught" ? clamp01(r.endT) : 0, r.frame ? clamp01(1 - r.frame.gap / 14) * 0.7 : 0);
    tint.copy(SKY_LOW);
    if (mood.current > 0) tint.lerp(TINT_UP, mood.current * 0.8);
    else tint.lerp(TINT_DOWN, -mood.current * 0.8);
    tint.lerp(TINT_DOWN, danger);
    haze.copy(tint);
    (scene.background as THREE.Color).copy(haze);
    (scene.fog as THREE.Fog).color.copy(haze);
    mat.color.copy(tint).lerp(SKY_TOP, 0.35).multiplyScalar(2.2);
    if (dome.current) dome.current.position.set(0, r.hNow, 0);
    if (moon.current) moon.current.position.set(-70, r.hNow + 62, -260);
  });
  return (
    <>
      <mesh ref={dome} material={mat} renderOrder={-1}>
        <sphereGeometry args={[300, 24, 16]} />
      </mesh>
      <mesh ref={moon}>
        <circleGeometry args={[9, 40]} />
        <meshBasicMaterial color="#c9cfdc" transparent opacity={0.55} fog={false} />
      </mesh>
    </>
  );
}

// ---------------- road ----------------

const TILE = 4;
const TILES = 56;

function roadTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "rgba(200,210,230,0.07)";
  g.lineWidth = 2;
  for (let i = 0; i <= 256; i += 32) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, 256);
    g.stroke();
    g.beginPath();
    g.moveTo(0, i);
    g.lineTo(256, i);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  return t;
}

function Road({ rt }: { rt: RtRef }) {
  const surf = useRef<THREE.InstancedMesh>(null);
  const lines = useRef<THREE.InstancedMesh>(null);
  const rails = useRef<THREE.InstancedMesh>(null);
  const tex = useMemo(() => roadTexture(), []);
  const parent = useMemo(() => new THREE.Object3D(), []);
  const child = useMemo(() => {
    const o = new THREE.Object3D();
    parent.add(o);
    return o;
  }, [parent]);
  const halfW = LANE_WIDTH * 1.5 + 0.35;

  useFrame(() => {
    const r = rt.current;
    if (!r || !surf.current || !lines.current || !rails.current) return;
    const d0 = Math.floor((r.dist - 14) / TILE) * TILE;
    for (let i = 0; i < TILES; i++) {
      const a = d0 + i * TILE;
      const b = a + TILE;
      const h1 = heightAt(r, a);
      const h2 = heightAt(r, b);
      parent.position.set(0, (h1 + h2) / 2, -((a + b) / 2 - r.dist));
      parent.rotation.set(Math.atan2(h2 - h1, TILE), 0, 0);
      parent.updateMatrixWorld();
      surf.current.setMatrixAt(i, parent.matrixWorld);
      for (let k = 0; k < 2; k++) {
        child.position.set((k ? 0.5 : -0.5) * LANE_WIDTH, 0.11, 0);
        child.scale.set(1, 1, 1);
        child.updateMatrixWorld();
        lines.current.setMatrixAt(i * 2 + k, child.matrixWorld);
        child.position.set((k ? 1 : -1) * halfW, 0.18, 0);
        child.updateMatrixWorld();
        rails.current.setMatrixAt(i * 2 + k, child.matrixWorld);
      }
    }
    surf.current.instanceMatrix.needsUpdate = true;
    lines.current.instanceMatrix.needsUpdate = true;
    rails.current.instanceMatrix.needsUpdate = true;
    tex.offset.y = 0;
  });

  return (
    <>
      <instancedMesh ref={surf} args={[undefined, undefined, TILES]} frustumCulled={false}>
        <boxGeometry args={[halfW * 2, 0.2, TILE + 0.04]} />
        <meshStandardMaterial color="#090c17" roughness={0.22} metalness={0.8} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.9} />
      </instancedMesh>
      <instancedMesh ref={lines} args={[undefined, undefined, TILES * 2]} frustumCulled={false}>
        <boxGeometry args={[0.07, 0.02, TILE * 0.55]} />
        <meshBasicMaterial color={glow("#dfe6f5", 1.4)} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={rails} args={[undefined, undefined, TILES * 2]} frustumCulled={false}>
        <boxGeometry args={[0.14, 0.14, TILE + 0.04]} />
        <meshBasicMaterial color={glow("#9fb0cc", 1.1)} toneMapped={false} />
      </instancedMesh>
    </>
  );
}

// ---------------- city ----------------

function windowTexture() {
  // dim warm windows, small and sparse: about one in eight lit, so the city reads as a city, not a disco
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, 64, 256);
  const rnd = mulberry32(11);
  for (let y = 5; y < 256; y += 8)
    for (let x = 5; x < 64; x += 8) {
      if (rnd() < 0.12) {
        const warm = 200 + Math.floor(rnd() * 40);
        g.fillStyle = `rgb(${warm},${warm - 30},${warm - 80})`;
        g.globalAlpha = 0.35 + rnd() * 0.45;
        g.fillRect(x, y, 3, 3);
      }
    }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Sample the window texture by world position (about one window per metre), not by stretched box UVs. */
function worldWindows(shader: { vertexShader: string; fragmentShader: string }) {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vWinPos;")
    .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWinPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vWinPos;")
    .replace(
      "#include <emissivemap_fragment>",
      "vec4 emissiveColor = texture2D(emissiveMap, vec2((vWinPos.x + vWinPos.z) * 0.125, vWinPos.y * 0.031));\ntotalEmissiveRadiance *= emissiveColor.rgb;",
    );
}

const BUILDINGS = 150;
const CITY_SPAN = 280;

function City({ rt }: { rt: RtRef }) {
  const towers = useRef<THREE.InstancedMesh>(null);
  const tops = useRef<THREE.InstancedMesh>(null);
  const masts = useRef<THREE.InstancedMesh>(null);
  const tex = useMemo(() => windowTexture(), []);
  const data = useMemo(() => {
    const rnd = mulberry32(7);
    return Array.from({ length: BUILDINGS }, (_, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      const h = 8 + Math.pow(rnd(), 1.6) * 40;
      return {
        x: side * (LANE_WIDTH * 1.5 + 5 + rnd() * 20),
        d: rnd() * CITY_SPAN,
        w: 2.5 + rnd() * 4,
        h,
        depth: 2.5 + rnd() * 4.5,
        // a setback crown on taller towers, a mast on some of them
        top: h > 18 && rnd() < 0.7 ? 0.45 + rnd() * 0.3 : 0,
        topH: 2 + rnd() * 6,
        mast: h > 22 && rnd() < 0.45 ? 3 + rnd() * 7 : 0,
      };
    });
  }, []);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    const r = rt.current;
    if (!r || !towers.current || !tops.current || !masts.current) return;
    data.forEach((b, i) => {
      const rel = (((b.d - r.dist) % CITY_SPAN) + CITY_SPAN) % CITY_SPAN;
      const d = r.dist - 24 + rel;
      const base = heightAt(r, d) - 14;
      const z = -(d - r.dist);
      tmp.position.set(b.x, base + (b.h + 14) / 2, z);
      tmp.scale.set(b.w, b.h + 14, b.depth);
      tmp.updateMatrix();
      towers.current!.setMatrixAt(i, tmp.matrix);
      const roof = base + b.h + 14;
      tmp.position.set(b.x, roof + b.topH / 2, z);
      tmp.scale.set(b.top ? b.w * b.top : 0.0001, b.top ? b.topH : 0.0001, b.top ? b.depth * b.top : 0.0001);
      tmp.updateMatrix();
      tops.current!.setMatrixAt(i, tmp.matrix);
      tmp.position.set(b.x, roof + (b.top ? b.topH : 0) + b.mast / 2, z);
      tmp.scale.set(b.mast ? 0.12 : 0.0001, b.mast || 0.0001, b.mast ? 0.12 : 0.0001);
      tmp.updateMatrix();
      masts.current!.setMatrixAt(i, tmp.matrix);
    });
    towers.current.instanceMatrix.needsUpdate = true;
    tops.current.instanceMatrix.needsUpdate = true;
    masts.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={towers} args={[undefined, undefined, BUILDINGS]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#0b0f1e" roughness={0.6} metalness={0.5} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={1.1} onBeforeCompile={worldWindows} />
      </instancedMesh>
      <instancedMesh ref={tops} args={[undefined, undefined, BUILDINGS]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#0d1224" roughness={0.6} metalness={0.5} />
      </instancedMesh>
      <instancedMesh ref={masts} args={[undefined, undefined, BUILDINGS]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#1a2033" roughness={0.5} metalness={0.7} />
      </instancedMesh>
    </>
  );
}

// ---------------- the runner (Blender model) ----------------

function Runner({ rt }: { rt: RtRef }) {
  const root = useRef<THREE.Group>(null);
  const prevX = useRef(0);
  useFrame((_, rawDt) => {
    const r = rt.current;
    if (!r || !root.current) return;
    const dt = Math.min(rawDt, 0.05);
    const x = currentX(r.lane, performance.now());
    const vx = (x - prevX.current) / Math.max(dt, 1e-3);
    prevX.current = x;
    root.current.position.set(x, r.hNow + 0.1, 0);
    root.current.rotation.z += (-vx * 0.018 - root.current.rotation.z) * 0.3;
    if (r.status === "caught") root.current.rotation.x += (-0.9 - root.current.rotation.x) * 0.08;
    else root.current.rotation.x = 0;
  });
  return (
    <group ref={root} scale={1.25}>
      <RunnerModel rt={rt} />
      <pointLight color="#9d7bff" intensity={5} distance={6} position={[0, 1.6, -0.8]} />
    </group>
  );
}

// ---------------- the Dump (Blender model) ----------------

function Dump({ rt }: { rt: RtRef }) {
  const body = useRef<THREE.Group>(null);
  const hands = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const skin = useMemo(() => new THREE.MeshStandardMaterial({ color: "#1a0508", roughness: 0.85, metalness: 0.2, emissive: "#5a0008", emissiveIntensity: 0.6, flatShading: true }), []);
  const crack = useMemo(() => new THREE.MeshBasicMaterial({ color: glow(C.dump, 3), toneMapped: false }), []);
  const z = useRef(30);

  useFrame((state) => {
    const r = rt.current;
    if (!r || !body.current) return;
    const t = state.clock.elapsedTime;
    const gap = r.frame?.gap ?? 30;
    let target = 7 + gap * 0.9;
    if (r.status === "intro") target = 16;
    if (r.status === "brief") target = 26;
    if (r.status === "caught") target = 4.5;
    z.current += (target - z.current) * (r.status === "caught" ? 0.06 : 0.1);
    const x = r.status === "caught" ? currentX(r.lane, performance.now()) : 0;
    body.current.position.set(x * 0.6, r.hNow, z.current);
    body.current.rotation.y = Math.sin(t * 1.6) * 0.06;
    // its giant fists reach into view when it is close
    const close = r.status === "running" ? clamp01(1 - gap / 11) : 0;
    if (hands.current) {
      hands.current.visible = close > 0.01;
      hands.current.position.set(0, r.hNow + 5.8 - close * 2.2, 10.5 - close * 8.5);
      hands.current.rotation.x = 0.4 + Math.sin(t * 6) * 0.08 * close;
    }
    if (light.current) {
      light.current.position.set(0, r.hNow + 3, Math.min(z.current, 16) - 2);
      light.current.intensity = 30 + clamp01(1 - gap / 25) * 160 + (r.status === "caught" ? 200 : 0);
    }
  });

  return (
    <>
      <group ref={body} scale={1.35}>
        <DumpModel rt={rt} />
      </group>
      <group ref={hands}>
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 3.4, 0, 0]} rotation={[0, 0, s * -0.5]}>
            <mesh material={skin}>
              <dodecahedronGeometry args={[1.1, 0]} />
            </mesh>
            {[-0.55, -0.18, 0.18, 0.55].map((f) => (
              <mesh key={f} material={skin} position={[f, -0.1, -1.1]} rotation={[0.5, 0, 0]}>
                <boxGeometry args={[0.3, 0.3, 1.1]} />
              </mesh>
            ))}
            <mesh material={crack} position={[0, 0.5, 0.3]} rotation={[0, 0, 0.6]}>
              <boxGeometry args={[1.2, 0.05, 0.08]} />
            </mesh>
          </group>
        ))}
      </group>
      <pointLight ref={light} color={C.dump} intensity={40} distance={34} decay={1.6} />
    </>
  );
}

// ---------------- gates ----------------

function Arch({ lane }: { lane: Lane }) {
  const col = glow(LANE_COLORS[lane], 2.4);
  return (
    <group position={[laneX(lane), 0, 0]}>
      <group scale={[1.02, 1.45, 1]}>
        <GateArchModel color={LANE_COLORS[lane]} />
      </group>
      <mesh position={[0, 5.95, -0.05]}>
        <planeGeometry args={[2.3, lane === 1 ? 1.5 : 0.95]} />
        <meshBasicMaterial color="#05060c" transparent opacity={0.82} />
      </mesh>
      <Text font={FONT} fontSize={0.78} maxWidth={2.2} lineHeight={0.95} textAlign="center" position={[0, 5.95, 0]} color={col} anchorX="center" anchorY="middle" outlineWidth={0.025} outlineColor="#000">
        {lane === 1 ? "BUY\nMORE" : LANE_LABELS[lane]}
      </Text>
      {/* lane floor glow */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.13, 4]}>
        <planeGeometry args={[2.2, 8]} />
        <meshBasicMaterial color={col} toneMapped={false} transparent opacity={0.12} depthWrite={false} />
      </mesh>
    </group>
  );
}

function Gate({ rt, i }: { rt: RtRef; i: number }) {
  const g = useRef<THREE.Group>(null);
  const sell = useRef<THREE.Group>(null);
  useFrame((state) => {
    const r = rt.current;
    if (!r || !g.current) return;
    const d = r.gateDists[i];
    const rel = d - r.dist;
    g.current.visible = rel > -6 && rel < 190 && r.status !== "brief";
    g.current.matrixWorldAutoUpdate = g.current.visible;
    if (!g.current.visible) return;
    g.current.position.set(0, heightAt(r, d), -rel);
    const passed = rel < 0;
    g.current.scale.setScalar(passed ? 1 + Math.min(1, -rel / 6) * 0.4 : 1);
    // Liquidity Sonar: a crumbling SELL arch shakes and sags
    const sonar = r.revealed.get(i)?.includes("sonar") ? r.pack.gates[i].hints.sonar : null;
    if (sell.current) {
      const crumble = sonar && sonar.lean === -1;
      const t = state.clock.elapsedTime;
      sell.current.rotation.z = crumble ? Math.sin(t * 23) * 0.04 + 0.12 : 0;
      sell.current.position.y = crumble ? -0.3 + Math.sin(t * 17) * 0.05 : 0;
    }
  });
  return (
    <group ref={g} visible={false}>
      <group ref={sell}>
        <Arch lane={-1} />
      </group>
      <Arch lane={0} />
      <Arch lane={1} />
      <HintFX rt={rt} i={i} />
    </group>
  );
}

// ---------------- power up visuals, inside a gate group (gate at z = 0, runner approaches from +z) ----------------

function HintFX({ rt, i }: { rt: RtRef; i: number }) {
  const whale = useRef<THREE.Mesh>(null);
  const crowd = useRef<THREE.Group>(null);
  const prints = useRef<THREE.Group>(null);
  const footMat = useMemo(() => new THREE.MeshBasicMaterial({ color: glow(C.gold, 2.6), toneMapped: false, transparent: true }), []);
  const humanMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#9fe8ff", emissive: "#22e4ff", emissiveIntensity: 0.8 }), []);
  const cardMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#b48a5a", roughness: 1 }), []);
  useFrame((state) => {
    const r = rt.current;
    if (!r) return;
    const used = r.revealed.get(i) ?? [];
    if (!used.length || r.gateDists[i] - r.dist > 200 || r.gateDists[i] < r.dist - 8) return;
    const H = r.pack.gates[i].hints;
    const t = state.clock.elapsedTime;
    const laneOf = (l: Lane | null) => (l === null ? null : laneX(l));
    // gate local space: the gate is at z = 0 and the runner at z = rel, so the approach is 0..rel
    const gd = r.gateDists[i];
    const rel = gd - r.dist;
    const yAt = (z: number) => heightAt(r, gd - z) - heightAt(r, gd);
    const span = Math.max(6, rel - 6);
    // Whale Watch: a giant shadow sweeps down the lane whales lean to, right in front of the runner
    if (whale.current) {
      const x = used.includes("whale") ? laneOf(H.whale.lean) : null;
      whale.current.visible = x !== null;
      if (x !== null) {
        const z = Math.max(2, rel - 8 - ((t * 16) % span));
        whale.current.position.set(x + Math.sin(t * 0.9) * 0.6, yAt(z) + 0.16, z);
      }
    }
    // Crowd Check: runners in the crowd's lane; cardboard cutouts when it is bots
    if (crowd.current) {
      const x = used.includes("crowd") ? laneOf(H.crowd.lean) : null;
      crowd.current.visible = x !== null;
      if (x !== null) {
        const bots = H.crowd.headline.includes("bots") && !H.crowd.headline.includes("only");
        crowd.current.children.forEach((m, k) => {
          const mesh = m as THREE.Mesh;
          mesh.material = bots ? cardMat : humanMat;
          mesh.scale.set(bots ? 1.6 : 1, 1, bots ? 0.12 : 1);
          const z = Math.max(2, rel - 14) - Math.floor(k / 3) * 1.8;
          mesh.position.set(x + ((k % 3) - 1) * 0.55, yAt(z) + 0.6 + (bots ? 0 : Math.abs(Math.sin(t * 10 + k)) * 0.15), z);
          mesh.rotation.z = bots ? Math.sin(t * 4 + k) * 0.15 : 0;
        });
      }
    }
    // Smart Money: glowing footprints toward the lane proven winners took
    if (prints.current) {
      const x = used.includes("smart") ? laneOf(H.smart.lean) : null;
      prints.current.visible = x !== null;
      if (x !== null) {
        prints.current.position.x = x;
        const step = Math.max(1.2, (rel - 5) / 14);
        prints.current.children.forEach((c, k) => {
          const z = 2 + k * step;
          c.position.set(k % 2 ? 0.28 : -0.28, yAt(z) + 0.14, z);
          c.visible = z < rel - 1;
        });
        footMat.opacity = 0.6 + Math.sin(t * 6) * 0.3;
      }
    }
  });
  return (
    <>
      <mesh ref={whale} rotation-x={-Math.PI / 2} scale={[1.6, 4.5, 1]} visible={false}>
        <circleGeometry args={[1.4, 32]} />
        <meshBasicMaterial color="#000" transparent opacity={0.8} depthWrite={false} />
        {/* a deep blue glowing rim so the shadow reads on the dark road */}
        <mesh position={[0, 0, 0.01]}>
          <ringGeometry args={[1.3, 1.55, 48]} />
          <meshBasicMaterial color={glow("#3b6bff", 2.4)} toneMapped={false} transparent opacity={0.9} depthWrite={false} />
        </mesh>
        <mesh position={[0, -0.9, 0.012]} scale={[0.5, 0.35, 1]}>
          <circleGeometry args={[1.4, 3]} />
          <meshBasicMaterial color={glow("#3b6bff", 1.6)} toneMapped={false} transparent opacity={0.5} depthWrite={false} />
        </mesh>
      </mesh>
      <group ref={crowd} visible={false}>
        {Array.from({ length: 9 }, (_, k) => (
          <mesh key={k}>
            <capsuleGeometry args={[0.18, 0.7, 4, 8]} />
          </mesh>
        ))}
      </group>
      <group ref={prints} visible={false}>
        {Array.from({ length: 14 }, (_, k) => (
          <mesh key={k} material={footMat} rotation-x={-Math.PI / 2} position={[k % 2 ? 0.28 : -0.28, 0.14, 2 + k * 2]}>
            <planeGeometry args={[0.24, 0.5]} />
          </mesh>
        ))}
      </group>
      <SonarBridge rt={rt} i={i} />
    </>
  );
}

function SonarBridge({ rt, i }: { rt: RtRef; i: number }) {
  const [state, setState] = useState<"none" | "solid" | "crumbling">("none");
  useFrame(() => {
    const r = rt.current;
    if (!r) return;
    const sonar = r.revealed.get(i)?.includes("sonar") ? r.pack.gates[i].hints.sonar : null;
    const next = !sonar ? "none" : sonar.lean === -1 ? "crumbling" : "solid";
    if (next !== state) setState(next);
  });
  const r = rt.current;
  if (state === "none" || !r) return null;
  return (
    <group position={[laneX(-1), 0.12, 5]}>
      <SellBridgeModel crumbling={state === "crumbling"} rt={rt} gateDist={r.gateDists[i]} />
    </group>
  );
}

// ---------------- the course: red candle walls and coin rows from the real price path ----------------

function Course({ rt }: { rt: RtRef }) {
  const bodies = useRef<THREE.InstancedMesh>(null);
  const wicks = useRef<THREE.InstancedMesh>(null);
  const coins = useRef<THREE.InstancedMesh>(null);
  const coinMarks = useRef<THREE.InstancedMesh>(null);
  const coin = useCoinMesh();
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const MAXC = 40;
  const MAXK = 90;
  useFrame((state) => {
    const r = rt.current;
    if (!r || !bodies.current || !wicks.current || !coins.current) return;
    const t = state.clock.elapsedTime;
    let nb = 0;
    let nc = 0;
    const visible = r.status !== "brief";
    for (const it of visible ? r.step.items : []) {
      const d = distAt(it.tau);
      const rel = d - r.dist;
      if (rel < -8 || rel > 175) continue;
      const st = r.itemState.get(it.id);
      const y = heightAt(r, d);
      if (it.kind === "candle" && nb < MAXC) {
        // a red candlestick: thick body, thin wick; a hit one topples
        const fall = st === "hit" ? Math.min(1.4, -rel * 0.25) : 0;
        tmp.position.set(laneX(it.lane), y + 1.25, -rel);
        tmp.rotation.set(-fall, 0, st === "hit" ? fall * 0.4 : 0);
        tmp.scale.set(1, 1, 1);
        tmp.updateMatrix();
        bodies.current.setMatrixAt(nb, tmp.matrix);
        tmp.position.set(laneX(it.lane), y + 1.25, -rel);
        tmp.updateMatrix();
        wicks.current.setMatrixAt(nb, tmp.matrix);
        nb++;
      } else if (it.kind === "coin" && nc < MAXK && st !== "got") {
        tmp.position.set(laneX(it.lane), y + 0.9 + Math.sin(t * 4 + it.id) * 0.08, -rel);
        tmp.rotation.set(0, t * 3 + it.id, 0);
        tmp.scale.setScalar(1);
        tmp.updateMatrix();
        coins.current.setMatrixAt(nc, tmp.matrix);
        coinMarks.current?.setMatrixAt(nc, tmp.matrix);
        nc++;
      }
    }
    bodies.current.count = nb;
    wicks.current.count = nb;
    coins.current.count = nc;
    if (coinMarks.current) {
      coinMarks.current.count = nc;
      coinMarks.current.instanceMatrix.needsUpdate = true;
    }
    bodies.current.instanceMatrix.needsUpdate = true;
    wicks.current.instanceMatrix.needsUpdate = true;
    coins.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={bodies} args={[undefined, undefined, MAXC]} frustumCulled={false}>
        <boxGeometry args={[1.5, 1.9, 0.5]} />
        <meshStandardMaterial color="#3a0610" emissive={C.sell} emissiveIntensity={1.4} roughness={0.35} metalness={0.2} />
      </instancedMesh>
      <instancedMesh ref={wicks} args={[undefined, undefined, MAXC]} frustumCulled={false}>
        <boxGeometry args={[0.12, 3.4, 0.12]} />
        <meshBasicMaterial color={glow(C.sell, 2.6)} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={coins} args={[coin.geometry, coin.material, MAXK]} frustumCulled={false} />
      {coin.extra[0] && <instancedMesh ref={coinMarks} args={[coin.extra[0].geometry, coin.extra[0].material, MAXK]} frustumCulled={false} />}
    </>
  );
}

// ---------------- coin bursts ----------------

function Coins({ rt }: { rt: RtRef }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const MAX = 64;
  useFrame((state) => {
    const r = rt.current;
    if (!r || !mesh.current) return;
    const t = state.clock.elapsedTime;
    let n = 0;
    for (const c of r.coins) {
      if (n >= MAX) break;
      if (c.alive) {
        tmp.position.set(laneX(c.lane), heightAt(r, c.d) + 0.9, -(c.d - r.dist));
        tmp.scale.setScalar(1);
      } else {
        // collected: fly up into the bag
        tmp.position.set(currentX(r.lane, performance.now()), r.hNow + 1.6 + (r.dist - c.d) * 0.8, 0.2);
        tmp.scale.setScalar(Math.max(0.01, 1 - (r.dist - c.d) * 0.6));
      }
      tmp.rotation.set(Math.PI / 2, 0, t * 5 + c.d);
      tmp.updateMatrix();
      mesh.current.setMatrixAt(n++, tmp.matrix);
    }
    mesh.current.count = n;
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, MAX]} frustumCulled={false}>
      <cylinderGeometry args={[0.34, 0.34, 0.08, 20]} />
      <meshBasicMaterial color={glow(C.gold, 2.2)} toneMapped={false} />
    </instancedMesh>
  );
}

// ---------------- live trending billboards (what is hot on Solana right now, from CoinGecko) ----------------

const BOARD_GAP = 70;

function Billboards({ rt }: { rt: RtRef }) {
  const [items, setItems] = useState<{ symbol: string; h24: number }[]>([]);
  useEffect(() => {
    fetch("/api/trending")
      .then((r) => r.json())
      .then((j) => setItems(j.items ?? []))
      .catch(() => {});
  }, []);
  const refs = useRef<(THREE.Group | null)[]>([]);
  const span = Math.max(1, items.length) * BOARD_GAP;
  useFrame(() => {
    const r = rt.current;
    if (!r) return;
    items.forEach((_, k) => {
      const g = refs.current[k];
      if (!g) return;
      const rel = ((((k * BOARD_GAP + 40 - r.dist) % span) + span) % span) - 10;
      const d = r.dist + rel;
      const side = k % 2 ? 1 : -1;
      g.visible = r.status !== "brief" || rel < 120;
      g.position.set(side * (LANE_WIDTH * 1.5 + 5.6), heightAt(r, d) + 5.6, -rel);
      g.scale.setScalar(1.45);
      g.rotation.y = -side * 0.55;
    });
  });
  if (!items.length) return null;
  return (
    <>
      {items.map((it, k) => {
        const up = it.h24 >= 0;
        const col = glow(up ? C.buy : C.sell, 2.2);
        return (
          <group key={it.symbol + k} ref={(el) => void (refs.current[k] = el)}>
            <mesh position={[0, -2.6, -0.2]}>
              <boxGeometry args={[0.18, 4, 0.18]} />
              <meshStandardMaterial color="#1a1428" metalness={0.6} roughness={0.4} />
            </mesh>
            <mesh>
              <boxGeometry args={[4.4, 2.3, 0.12]} />
              <meshStandardMaterial color="#0b0816" roughness={0.6} />
            </mesh>
            <mesh position={[0, 0, 0.07]}>
              <planeGeometry args={[4.5, 2.4]} />
              <meshBasicMaterial color={glow("#dfe6f5", 1.3)} toneMapped={false} wireframe />
            </mesh>
            <Text font={FONT} fontSize={0.62} position={[0, 0.35, 0.08]} color="#f3efff" anchorX="center" anchorY="middle" maxWidth={4.1}>
              {it.symbol.toUpperCase()}
            </Text>
            <Text font={FONT} fontSize={0.5} position={[0, -0.35, 0.08]} color={col} anchorX="center" anchorY="middle">
              {`${up ? "+" : ""}${it.h24.toFixed(1)}%`}
            </Text>
            <Text font={FONT} fontSize={0.16} position={[0, -0.92, 0.08]} color="#9aa0c8" anchorX="center" anchorY="middle">
              LIVE NOW · TRENDING ON COINGECKO
            </Text>
          </group>
        );
      })}
    </>
  );
}

// ---------------- post fx that react to hits ----------------

function Fx({ rt, lite }: { rt: RtRef; lite: boolean }) {
  const offset = useMemo(() => new THREE.Vector2(0, 0), []);
  useFrame(() => {
    const r = rt.current;
    if (!r) return;
    const k = (r.fx.flashRight ? 0.0006 : 0.004) * r.fx.flash + r.fx.shake * 0.0015;
    offset.set(k, k * 0.6);
  });
  return (
    lite ? (
      <EffectComposer multisampling={0}>
        <Bloom intensity={0.8} luminanceThreshold={0.78} mipmapBlur levels={4} />
      </EffectComposer>
    ) : (
      <EffectComposer multisampling={0}>
        <Bloom intensity={0.85} luminanceThreshold={0.75} mipmapBlur />
        <ChromaticAberration offset={offset} blendFunction={BlendFunction.NORMAL} radialModulation={false} modulationOffset={0} />
        <Vignette eskil={false} offset={0.22} darkness={0.8} />
      </EffectComposer>
    )
  );
}

export default function World({ rt, onStatus, lite = false }: { rt: RtRef; onStatus: (s: Status) => void; lite?: boolean }) {
  const gates = rt.current?.pack.gates.length ?? 0;
  return (
    <>
      <ambientLight intensity={0.35} />
      <hemisphereLight args={["#5a4bff", "#120018", 0.5]} />
      <directionalLight position={[6, 14, 4]} intensity={0.7} color="#8fa8ff" />
      <Driver rt={rt} onStatus={onStatus} />
      <Sky rt={rt} />
      <Road rt={rt} />
      <City rt={rt} />
      <Runner rt={rt} />
      <Dump rt={rt} />
      {Array.from({ length: gates }, (_, i) => (
        <Gate key={i} rt={rt} i={i} />
      ))}
      <Course rt={rt} />
      <Billboards rt={rt} />
      <Coins rt={rt} />
      <Fx rt={rt} lite={lite} />
    </>
  );
}

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
