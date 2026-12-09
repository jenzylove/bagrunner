"use client";

import { Environment, Lightformer, Text } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Bloom, ChromaticAberration, EffectComposer, Noise, Vignette } from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { priceBefore } from "@/pack/build";
import type { Lane } from "@/pack/types";
import { buzz } from "./audio";
import { GateArchModel, RunnerModel, SellBridgeModel, useCoinMesh } from "./Models";
import { currentX, LANE_WIDTH, laneX, switchProgress } from "./lanes";
import { distAt, momentum, realT, RUN_SECONDS, speedAt } from "./run";
import { heightAt, HEIGHT_PER_LN, nextGate, powerWindow, smoothLnAt, type Runtime, type Status } from "./runtime";

type RtRef = React.MutableRefObject<Runtime | null>;

export const FONT = "/fonts/archivo-x-800.ttf";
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
        if (ev.item.kind !== "coin") {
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
          r.coinFx = { at: r.tau, usd: (r.tau - r.coinFx.at < 0.8 ? r.coinFx.usd : 0) + ev.item.value, n: r.coinFx.n + 1 };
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
        r.waveAt = r.tau;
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
          r.fx.lookBack = 1; // a quick look back at the collapse lurching closer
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
    const runPos = new THREE.Vector3(x * 0.5, h + 4.3, 8.6);
    const runLook = new THREE.Vector3(x * 0.3, h + 0.8 + ahead * 0.5, -16);
    if (r.status === "brief") {
      // a slow glide down the calm road
      const a = state.clock.elapsedTime * 0.2;
      cam.position.set(Math.sin(a) * 1.2, 5.2 + Math.sin(a * 0.7) * 0.3, 11);
      look.set(Math.sin(a * 0.8) * 0.6, 1.2, -30);
    } else if (r.status === "intro") {
      const t = smooth(r.introT / 2.6);
      // open facing the runner, the collapse glowing behind it, then swing round behind
      const front = new THREE.Vector3(1.8, h + 2.6, -9);
      const frontLook = new THREE.Vector3(0, h + 1.4, 8);
      cam.position.lerpVectors(front, runPos, t);
      // swing wide around the runner instead of through it
      cam.position.x += Math.sin(t * Math.PI) * 8;
      cam.position.y += Math.sin(t * Math.PI) * 3;
      look.lerpVectors(frontLook, runLook, t);
    } else if (r.status === "caught") {
      const t = smooth(r.endT / 1.2);
      cam.position.lerpVectors(runPos, new THREE.Vector3(x + 2.5, h + 1.4, -5.5), t);
      look.lerpVectors(runLook, new THREE.Vector3(x, h + 3.5, 6), t);
    } else {
      cam.position.copy(runPos);
      look.copy(runLook);
      if (r.fx.lookBack > 0 && r.status === "running") {
        const k = Math.sin(r.fx.lookBack * Math.PI) * 0.85;
        cam.position.y += k * 1.6;
        look.lerp(new THREE.Vector3(x * 0.3, h + 0.5, 22), k);
        r.fx.lookBack = Math.max(0, r.fx.lookBack - dt * 1.4);
      }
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

const SKY_TOP = new THREE.Color("#010204");
const SKY_LOW = new THREE.Color("#0b111c");
const TINT_UP = new THREE.Color("#0a1d1a"); // a faint green wash while the price rises
const TINT_DOWN = new THREE.Color("#24090a"); // red smoke while it dumps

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
    scene.fog = new THREE.Fog(SKY_LOW.clone(), 22, 160);
  }, [scene]);
  useFrame(() => {
    const r = rt.current;
    if (!r) return;
    if (!(scene.background instanceof THREE.Color)) scene.background = SKY_LOW.clone();
    if (!(scene.fog instanceof THREE.Fog)) scene.fog = new THREE.Fog(SKY_LOW.clone(), 22, 160);
    // the sky follows the market: recent momentum (past only), plus the Dump closing in and the catch
    const target = r.status === "brief" ? 0 : Math.max(-1, Math.min(1, r.mom * 8));
    mood.current += (target - mood.current) * 0.02;
    const danger = Math.max(r.fx.signal * 0.35, r.status === "caught" ? clamp01(r.endT) * 0.6 : 0, r.frame ? clamp01(1 - r.frame.gap / 14) * 0.35 : 0);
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
        <meshBasicMaterial color="#c9cfdc" transparent opacity={0.22} fog={false} />
      </mesh>
    </>
  );
}

// ---------------- road ----------------

const TILE = 4;
const TILES = 56;

/** Wet asphalt: a speckled aggregate colour map, and a roughness map where puddles read as mirror smooth. */
function roadTextures() {
  const N = 512;
  const rnd = mulberry32(3);
  const col = document.createElement("canvas");
  col.width = col.height = N;
  const g = col.getContext("2d")!;
  g.fillStyle = "#16171b";
  g.fillRect(0, 0, N, N);
  for (let i = 0; i < 9000; i++) {
    const v = 14 + Math.floor(rnd() * 26);
    g.fillStyle = `rgb(${v},${v},${v + 3})`;
    g.fillRect(rnd() * N, rnd() * N, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  // tar seams across the slabs
  g.strokeStyle = "rgba(0,0,0,0.55)";
  g.lineWidth = 3;
  for (const y of [0, N / 2]) {
    g.beginPath();
    g.moveTo(0, y + 1);
    g.lineTo(N, y + 1);
    g.stroke();
  }
  const rough = document.createElement("canvas");
  rough.width = rough.height = N;
  const h = rough.getContext("2d")!;
  h.fillStyle = "rgb(150,150,150)";
  h.fillRect(0, 0, N, N);
  // fine grain, then smoother wheel tracks down each lane: the wet road shines along where traffic runs
  for (let i = 0; i < 14000; i++) {
    const v = 120 + Math.floor(rnd() * 60);
    h.fillStyle = `rgb(${v},${v},${v})`;
    h.fillRect(rnd() * N, rnd() * N, 2, 2);
  }
  for (let lane = 0; lane < 3; lane++) {
    for (const off of [-0.22, 0.22]) {
      const cx = ((lane + 0.5) / 3 + off / 3) * N;
      for (let y = 0; y < N; y += 2) {
        const w = 10 + Math.sin(y * 0.05 + lane) * 3 + rnd() * 4;
        const x = cx + Math.sin(y * 0.013 + off * 9) * 4;
        const grad = h.createLinearGradient(x - w, 0, x + w, 0);
        grad.addColorStop(0, "rgba(40,40,40,0)");
        grad.addColorStop(0.5, "rgba(60,60,60,0.3)");
        grad.addColorStop(1, "rgba(40,40,40,0)");
        h.fillStyle = grad;
        h.fillRect(x - w, y, w * 2, 2);
      }
    }
  }
  const mk = (c: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 0.5);
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { map: mk(col, true), rough: mk(rough, false) };
}

function Road({ rt }: { rt: RtRef }) {
  const surf = useRef<THREE.InstancedMesh>(null);
  const lines = useRef<THREE.InstancedMesh>(null);
  const rails = useRef<THREE.InstancedMesh>(null);
  const barrier = useRef<THREE.InstancedMesh>(null);
  const tex = useMemo(() => roadTextures(), []);
  const parent = useMemo(() => new THREE.Object3D(), []);
  const child = useMemo(() => {
    const o = new THREE.Object3D();
    parent.add(o);
    return o;
  }, [parent]);
  const halfW = LANE_WIDTH * 1.5 + 0.35;

  useFrame(() => {
    const r = rt.current;
    if (!r || !surf.current || !lines.current || !rails.current || !barrier.current) return;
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
        child.position.set((k ? 0.5 : -0.5) * LANE_WIDTH, 0.105, 0);
        child.updateMatrixWorld();
        lines.current.setMatrixAt(i * 2 + k, child.matrixWorld);
        // a low dark crash barrier with a thin LED strip along its top
        child.position.set((k ? 1 : -1) * halfW, 0.38, 0);
        child.updateMatrixWorld();
        barrier.current.setMatrixAt(i * 2 + k, child.matrixWorld);
        child.position.set((k ? 1 : -1) * (halfW - 0.1), 0.67, 0);
        child.updateMatrixWorld();
        rails.current.setMatrixAt(i * 2 + k, child.matrixWorld);
      }
    }
    surf.current.instanceMatrix.needsUpdate = true;
    lines.current.instanceMatrix.needsUpdate = true;
    rails.current.instanceMatrix.needsUpdate = true;
    barrier.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={surf} args={[undefined, undefined, TILES]} frustumCulled={false}>
        <boxGeometry args={[halfW * 2, 0.2, TILE + 0.02]} />
        <meshStandardMaterial map={tex.map} roughnessMap={tex.rough} roughness={0.55} metalness={0.35} envMapIntensity={1.3} color="#7d8087" />
      </instancedMesh>
      <instancedMesh ref={lines} args={[undefined, undefined, TILES * 2]} frustumCulled={false}>
        <boxGeometry args={[0.06, 0.01, TILE * 0.45]} />
        <meshStandardMaterial color="#d8dbe2" roughness={0.4} emissive="#d8dbe2" emissiveIntensity={0.25} />
      </instancedMesh>
      <instancedMesh ref={barrier} args={[undefined, undefined, TILES * 2]} frustumCulled={false}>
        <boxGeometry args={[0.22, 0.56, TILE + 0.02]} />
        <meshStandardMaterial color="#14161c" roughness={0.3} metalness={0.8} envMapIntensity={1.5} />
      </instancedMesh>
      <instancedMesh ref={rails} args={[undefined, undefined, TILES * 2]} frustumCulled={false}>
        <boxGeometry args={[0.025, 0.025, TILE + 0.02]} />
        <meshBasicMaterial color={glow("#cfe0ff", 2.2)} toneMapped={false} />
      </instancedMesh>
    </>
  );
}

// ---------------- city ----------------

function windowTexture() {
  // 64 x 64 window cells (each 1.2 m wide, 3 m tall): whole floors lit like late offices, most of the city dark
  const CELL = 8;
  const c = document.createElement("canvas");
  c.width = c.height = 64 * CELL;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, c.width, c.height);
  const rnd = mulberry32(11);
  for (let row = 0; row < 64; row++) {
    const busy = rnd() < 0.22;
    const warm = rnd() < 0.35;
    for (let col = 0; col < 64; col++) {
      if (rnd() > (busy ? 0.75 : 0.04)) continue;
      const k = 0.35 + rnd() * 0.55;
      g.fillStyle = warm ? `rgba(255,214,160,${k})` : `rgba(196,214,240,${k})`;
      g.fillRect(col * CELL + 1, row * CELL + 2, CELL - 2, CELL - 4);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.anisotropy = 8;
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
      "vec4 emissiveColor = texture2D(emissiveMap, vec2((vWinPos.x + vWinPos.z) / 44.8, vWinPos.y / 140.8));\ntotalEmissiveRadiance *= emissiveColor.rgb;",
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
      const h = 18 + Math.pow(rnd(), 1.4) * 70;
      const w = 7 + rnd() * 9;
      return {
        x: side * (LANE_WIDTH * 1.5 + 5 + w / 2 + rnd() * 18),
        d: rnd() * CITY_SPAN,
        w,
        h,
        depth: 7 + rnd() * 9,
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
        <meshStandardMaterial color="#121722" roughness={0.55} metalness={0.25} envMapIntensity={0.25} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={1.15} onBeforeCompile={worldWindows} />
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
    root.current.rotation.x = 0; // the rig animates its own fall when caught
  });
  return (
    <group ref={root}>
      <RunnerModel rt={rt} />
      <pointLight color="#ffd9a0" intensity={2.5} distance={6} position={[0, 2.2, -1.2]} />
    </group>
  );
}

// ---------------- the Dump: the collapse. The road behind you breaking apart into lava, chasing you ----------------

const CHUNKS = 90;
const SMOKE = 10;

function Dump({ rt }: { rt: RtRef }) {
  const chunks = useRef<THREE.InstancedMesh>(null);
  const lavaField = useRef<THREE.Mesh>(null);
  const edge = useRef<THREE.Mesh>(null);
  const smoke = useRef<THREE.InstancedMesh>(null);
  const light = useRef<THREE.PointLight>(null);
  const front = useRef(30);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(() => {
    const rnd = mulberry32(23);
    return Array.from({ length: CHUNKS }, () => ({ x: (rnd() - 0.5) * 9, z: rnd() * 10, s: 0.25 + rnd() * 0.6, spin: (rnd() - 0.5) * 4, ph: rnd() * 6.28, rise: 0.6 + rnd() * 2.2 }));
  }, []);
  const smokeSeeds = useMemo(() => {
    const rnd = mulberry32(41);
    return Array.from({ length: SMOKE }, () => ({ x: (rnd() - 0.5) * 10, z: 1 + rnd() * 8, s: 4 + rnd() * 5, ph: rnd() }));
  }, []);

  useFrame((state) => {
    const r = rt.current;
    if (!r || !chunks.current || !smoke.current) return;
    const t = state.clock.elapsedTime;
    const gap = r.frame?.gap ?? 30;
    // where the edge of the collapse sits behind the runner (the camera is at z ~ 9.8)
    let target = 1.5 + gap * 0.55;
    if (r.status === "brief") target = 60;
    if (r.status === "intro") target = 12;
    if (r.status === "caught") target = -1.5;
    front.current += (target - front.current) * (r.status === "caught" ? 0.05 : 0.08);
    const f = front.current;
    const h = r.hNow;
    seeds.forEach((c, i) => {
      // chunks of road tear loose and tumble up out of the lava
      const k = (t * 0.35 + c.ph) % 1;
      const z = f + c.z * (0.4 + k * 0.6);
      tmp.position.set(c.x, h - 0.3 + Math.sin(k * Math.PI) * c.rise, z);
      tmp.rotation.set(t * c.spin + c.ph, t * c.spin * 0.6, c.ph);
      // keep chunks out of the lens while running: the camera only turns to face them on the catch
      const hide = r.status !== "caught" && z > 6;
      tmp.scale.set(hide ? 1e-4 : c.s * 1.4, hide ? 1e-4 : c.s * 0.35, hide ? 1e-4 : c.s);
      tmp.updateMatrix();
      chunks.current!.setMatrixAt(i, tmp.matrix);
    });
    chunks.current.instanceMatrix.needsUpdate = true;
    smokeSeeds.forEach((s, i) => {
      const k = (t * 0.08 + s.ph) % 1;
      tmp.position.set(s.x, h + 1 + k * 9, f + s.z);
      tmp.rotation.set(0, 0, k * 2);
      tmp.scale.setScalar(s.s * (0.6 + k));
      tmp.updateMatrix();
      smoke.current!.setMatrixAt(i, tmp.matrix);
    });
    smoke.current.instanceMatrix.needsUpdate = true;
    if (lavaField.current) lavaField.current.position.set(0, h - 0.05, f + 18);
    if (edge.current) {
      edge.current.position.set(0, h + 0.05, f);
      (edge.current.material as THREE.MeshBasicMaterial).opacity = 0.6 + Math.sin(t * 9) * 0.2;
    }
    if (light.current) {
      light.current.position.set(0, h + 2.5, Math.min(f, 16) - 1);
      light.current.intensity = 25 + clamp01(1 - gap / 25) * 170 + (r.status === "caught" ? 90 : 0);
    }
  });

  return (
    <>
      <instancedMesh ref={chunks} args={[undefined, undefined, CHUNKS]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#3a3835" roughness={0.85} metalness={0.1} emissive="#ff3a0a" emissiveIntensity={0.12} flatShading />
      </instancedMesh>
      <mesh ref={lavaField} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[14, 36]} />
        <meshBasicMaterial color={glow("#ff4a12", 1.6)} toneMapped={false} />
      </mesh>
      {/* the jagged glowing line where road turns to lava */}
      <mesh ref={edge} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[9.5, 0.6]} />
        <meshBasicMaterial color={glow("#ffb03a", 3)} toneMapped={false} transparent />
      </mesh>
      <instancedMesh ref={smoke} args={[undefined, undefined, SMOKE]} frustumCulled={false}>
        <circleGeometry args={[1, 16]} />
        <meshBasicMaterial color="#1a0606" transparent opacity={0.45} depthWrite={false} />
      </instancedMesh>
      <pointLight ref={light} color="#ff4a1a" intensity={40} distance={16} decay={2} />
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
      <Text font={FONT} fontSize={0.52} maxWidth={2.3} lineHeight={1} letterSpacing={0.04} textAlign="center" position={[0, 5.95, 0]} color={col} anchorX="center" anchorY="middle" outlineWidth={0.025} outlineColor="#000">
        {lane === 1 ? "BUY\nMORE" : LANE_LABELS[lane]}
      </Text>
      {/* lane floor glow */}
      {[-1.02, 1.02].map((ex) => (
        <mesh key={ex} rotation-x={-Math.PI / 2} position={[ex, 0.115, 2]}>
          <planeGeometry args={[0.035, 4]} />
          <meshBasicMaterial color={col} toneMapped={false} transparent opacity={0.3} depthWrite={false} />
        </mesh>
      ))}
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
      <mesh ref={whale} rotation-x={-Math.PI / 2} scale={[1.1, 3.4, 1]} visible={false}>
        <planeGeometry args={[2.4, 2.4]} />
        <meshBasicMaterial map={soft()} color={glow("#2f6bff", 1.4)} toneMapped={false} transparent opacity={0.75} blending={THREE.AdditiveBlending} depthWrite={false} />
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

// ---------------- the course: the road breaks where the real price fell, coins sit where it rose ----------------

function crackTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, 256, 256);
  const rnd = mulberry32(5);
  g.lineCap = "round";
  g.lineJoin = "round";
  // a fissure: one main jagged split across the lane with thin branches, a molten glow around a white hot core
  const paths: [number, number][][] = [];
  const main: [number, number][] = [];
  let x = 8;
  let y = 128 + (rnd() - 0.5) * 30;
  while (x < 248) {
    main.push([x, y]);
    x += 10 + rnd() * 14;
    y += (rnd() - 0.5) * 22;
  }
  paths.push(main);
  for (let b = 0; b < 6; b++) {
    const [sx, sy] = main[1 + Math.floor(rnd() * (main.length - 2))];
    const br: [number, number][] = [[sx, sy]];
    const dir = rnd() < 0.5 ? -1 : 1;
    let bx = sx;
    let by = sy;
    for (let k = 0; k < 3 + rnd() * 3; k++) {
      bx += (rnd() - 0.3) * 16;
      by += dir * (6 + rnd() * 12);
      br.push([bx, by]);
    }
    paths.push(br);
  }
  const stroke = (w: number, style: string, blur: number) => {
    g.strokeStyle = style;
    g.shadowColor = style;
    g.shadowBlur = blur;
    paths.forEach((p, i) => {
      g.lineWidth = i === 0 ? w : w * 0.45;
      g.beginPath();
      p.forEach(([px, py], k) => (k ? g.lineTo(px, py) : g.moveTo(px, py)));
      g.stroke();
    });
  };
  stroke(9, "rgba(255,70,10,0.35)", 12);
  stroke(3.2, "rgba(255,140,40,1)", 4);
  stroke(1.1, "rgba(255,240,200,1)", 0);
  return new THREE.CanvasTexture(c);
}

const MAXH = 60;

function Course({ rt }: { rt: RtRef }) {
  const cracks = useRef<THREE.InstancedMesh>(null);
  const holes = useRef<THREE.InstancedMesh>(null);
  const lava = useRef<THREE.InstancedMesh>(null);
  const debris = useRef<THREE.InstancedMesh>(null);
  const warn = useRef<THREE.InstancedMesh>(null);
  const coins = useRef<THREE.InstancedMesh>(null);
  const coinMarks = useRef<THREE.InstancedMesh>(null);
  const coin = useCoinMesh();
  const crackTex = useMemo(() => crackTexture(), []);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const MAXK = 90;
  useFrame((state) => {
    const r = rt.current;
    if (!r || !cracks.current || !holes.current || !lava.current || !debris.current || !warn.current || !coins.current) return;
    const t = state.clock.elapsedTime;
    let nc = 0,
      nh = 0,
      nl = 0,
      nd = 0,
      nw = 0,
      nk = 0;
    const visible = r.status !== "brief";
    for (const it of visible ? r.step.items() : []) {
      const d = distAt(it.tau);
      const rel = d - r.dist;
      if (rel < -8 || rel > 175) continue;
      const st = r.itemState.get(it.id);
      // after a call the new road rolls toward the runner as a wave: far first, near last
      if (it.kind !== "coin" && it.tau > r.waveAt && rel < 175 - (r.tau - r.waveAt) * 140) continue;
      const y = heightAt(r, d);
      const x = laneX(it.lane);
      if (it.kind === "crack" && nc < MAXH) {
        // glowing cracks across the lane
        tmp.position.set(x, y + 0.112, -rel);
        tmp.rotation.set(-Math.PI / 2, 0, ((it.id % 5) - 2) * 0.12);
        tmp.scale.set(2.6, 1.6, 1);
        tmp.updateMatrix();
        cracks.current.setMatrixAt(nc++, tmp.matrix);
      } else if (it.kind === "pothole" && nh < MAXH) {
        // a hole with lava glowing inside
        tmp.position.set(x, y + 0.12, -rel);
        tmp.rotation.set(-Math.PI / 2, 0, 0);
        tmp.scale.set(1.05, 1.3, 1);
        tmp.updateMatrix();
        holes.current.setMatrixAt(nh++, tmp.matrix);
        tmp.position.set(x, y + 0.13, -rel);
        const pulse = 1 + Math.sin(t * 5 + it.id) * 0.015;
        tmp.scale.set(1.05 * pulse, 1.3 * pulse, 1);
        tmp.updateMatrix();
        lava.current.setMatrixAt(nl++, tmp.matrix);
      } else if (it.kind === "debris" && nd < MAXH) {
        // a chunk of building falling onto the lane; a red circle on the road warns first
        // a slab of concrete dropping onto the lane, tumbling slowly; a thin ring marks where it lands
        const fallH = st === "hit" ? 0 : Math.min(4, Math.max(0, rel - 8) * 0.045);
        const spin = fallH > 0.05 ? t * 0.9 : 0;
        tmp.position.set(x, y + 0.42 + fallH, -rel);
        tmp.rotation.set(0.25 + spin * 0.6 + (it.id % 3) * 0.2, (it.id % 7) * 0.7, 0.18 + spin * 0.3);
        tmp.scale.set(st === "hit" ? 1.1 : 1.6, st === "hit" ? 0.35 : 0.6, st === "hit" ? 0.8 : 1.2);
        tmp.updateMatrix();
        debris.current.setMatrixAt(nd++, tmp.matrix);
        if (rel < 90 && rel > 0) {
          tmp.position.set(x, y + 0.115, -rel);
          tmp.rotation.set(-Math.PI / 2, 0, 0);
          tmp.scale.setScalar(1.25 - Math.min(1, fallH / 4) * 0.5);
          tmp.updateMatrix();
          warn.current.setMatrixAt(nw++, tmp.matrix);
        }
      } else if (it.kind === "coin" && nk < MAXK && st !== "got") {
        tmp.position.set(x, y + 0.9 + Math.sin(t * 4 + it.id) * 0.08, -rel);
        tmp.rotation.set(0, t * 3 + it.id, 0);
        tmp.scale.setScalar(1);
        tmp.updateMatrix();
        coins.current.setMatrixAt(nk, tmp.matrix);
        coinMarks.current?.setMatrixAt(nk, tmp.matrix);
        nk++;
      }
    }
    for (const [m, n] of [
      [cracks.current, nc],
      [holes.current, nh],
      [lava.current, nl],
      [debris.current, nd],
      [warn.current, nw],
      [coins.current, nk],
    ] as [THREE.InstancedMesh, number][]) {
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
    }
    if (coinMarks.current) {
      coinMarks.current.count = nk;
      coinMarks.current.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <>
      <instancedMesh ref={cracks} args={[undefined, undefined, MAXH]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={crackTex} color={glow("#ffffff", 1.8)} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={holes} args={[undefined, undefined, MAXH]} frustumCulled={false}>
        <circleGeometry args={[1, 28]} />
        <meshStandardMaterial color="#050506" roughness={0.9} />
      </instancedMesh>
      {/* the pothole's broken edge, glowing from the heat below */}
      <instancedMesh ref={lava} args={[undefined, undefined, MAXH]} frustumCulled={false}>
        <ringGeometry args={[0.9, 1.04, 28]} />
        <meshBasicMaterial color={glow("#ff6a1a", 2.2)} transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={debris} args={[undefined, undefined, MAXH]} frustumCulled={false}>
        <icosahedronGeometry args={[0.8, 0]} />
        <meshStandardMaterial color="#3c3c40" roughness={1} metalness={0} flatShading />
      </instancedMesh>
      <instancedMesh ref={warn} args={[undefined, undefined, MAXH]} frustumCulled={false}>
        <planeGeometry args={[2, 2]} />
        <meshBasicMaterial map={soft()} color="#ff5a1a" transparent opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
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

/** A soft round falloff, white in the middle: shadows and glows without hard edges. */
function softTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.55, "rgba(255,255,255,0.55)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
let SOFT: THREE.Texture | null = null;
const soft = () => (SOFT ??= softTexture());

/** A backlit LCD: deep navy falling to black, fine scanlines, a soft hot spot. */
function screenTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, "#1a2336");
  grad.addColorStop(1, "#06080e");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 128);
  const spot = g.createRadialGradient(70, 40, 0, 70, 40, 140);
  spot.addColorStop(0, "rgba(120,150,210,0.18)");
  spot.addColorStop(1, "rgba(120,150,210,0)");
  g.fillStyle = spot;
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = "rgba(0,0,0,0.22)";
  for (let y = 0; y < 128; y += 2) g.fillRect(0, y, 256, 1);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------- reflections: a studio light rig baked into an environment map (no network HDR) ----------------

function Reflections() {
  return (
    <Environment resolution={256} frames={1} background={false}>
      {/* a warm city glow low on the horizon ahead: the long sheen down the wet road */}
      <Lightformer form="rect" intensity={1.8} color="#ffd6bc" position={[0, 1.5, -40]} scale={[90, 5, 1]} />
      <Lightformer form="rect" intensity={0.9} color="#b9c8e6" position={[0, 6, -40]} scale={[90, 4, 1]} />
      {/* cool side strips: clean highlights down the runner and barriers */}
      <Lightformer form="rect" intensity={1.6} color="#a9c1ff" position={[-20, 6, 0]} rotation-y={Math.PI / 2} scale={[40, 2, 1]} />
      <Lightformer form="rect" intensity={1.2} color="#a9c1ff" position={[20, 6, 0]} rotation-y={-Math.PI / 2} scale={[40, 2, 1]} />
      {/* the collapse behind: an orange rim */}
      <Lightformer form="rect" intensity={2.4} color="#ff5a1f" position={[0, 2, 30]} rotation-y={Math.PI} scale={[30, 4, 1]} />
      <Lightformer form="rect" intensity={0.4} color="#1b2438" position={[0, 30, 0]} rotation-x={Math.PI / 2} scale={[60, 60, 1]} />
    </Environment>
  );
}

// ---------------- rain: thin streaks around the camera, lit by the scene ----------------

const DROPS = 900;

function Rain({ rt, lite }: { rt: RtRef; lite: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(() => {
    const rnd = mulberry32(77);
    return Array.from({ length: DROPS }, () => ({ x: (rnd() - 0.5) * 34, z: -55 + rnd() * 66, ph: rnd(), v: 0.8 + rnd() * 0.4 }));
  }, []);
  useFrame((state) => {
    const r = rt.current;
    if (!r || !mesh.current) return;
    const t = state.clock.elapsedTime;
    const n = lite ? DROPS / 3 : DROPS;
    for (let i = 0; i < n; i++) {
      const s = seeds[i];
      const k = (t * 1.6 * s.v + s.ph) % 1;
      tmp.position.set(s.x, r.hNow + 16 - k * 17, s.z);
      tmp.rotation.set(0.18, 0, 0.05);
      tmp.updateMatrix();
      mesh.current.setMatrixAt(i, tmp.matrix);
    }
    mesh.current.count = n;
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, DROPS]} frustumCulled={false}>
      <boxGeometry args={[0.012, 0.75, 0.012]} />
      <meshBasicMaterial color="#9fb3d6" transparent opacity={0.22} depthWrite={false} blending={THREE.AdditiveBlending} />
    </instancedMesh>
  );
}

// ---------------- embers: sparks rising from the broken road near the runner ----------------

const EMBERS = 220;

function Embers({ rt }: { rt: RtRef }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(() => {
    const rnd = mulberry32(91);
    return Array.from({ length: 10 }, () => ({ x: (rnd() - 0.5) * 1.6, z: (rnd() - 0.5) * 1.6, ph: rnd(), v: 0.5 + rnd() * 0.8, sway: rnd() * 6 }));
  }, []);
  useFrame((state) => {
    const r = rt.current;
    if (!r || !mesh.current) return;
    const t = state.clock.elapsedTime;
    let n = 0;
    if (r.status !== "brief") {
      for (const it of r.step.items()) {
        if (it.kind === "coin") continue;
        const d = distAt(it.tau);
        const rel = d - r.dist;
        if (rel < -4 || rel > 70) continue;
        const per = it.kind === "crack" ? 4 : 10;
        const y0 = heightAt(r, d);
        for (let k = 0; k < per && n < EMBERS; k++) {
          const s = seeds[k];
          const life = (t * 0.45 * s.v + s.ph + it.id * 0.137) % 1;
          tmp.position.set(laneX(it.lane) + s.x + Math.sin(t * 2 + s.sway) * 0.15 * life, y0 + 0.15 + life * 2.6, -rel + s.z);
          tmp.scale.setScalar((1 - life) * 1);
          tmp.updateMatrix();
          mesh.current.setMatrixAt(n++, tmp.matrix);
        }
      }
    }
    mesh.current.count = n;
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, EMBERS]} frustumCulled={false}>
      <boxGeometry args={[0.05, 0.05, 0.05]} />
      <meshBasicMaterial color={glow("#ff8a2a", 3)} toneMapped={false} />
    </instancedMesh>
  );
}

function Billboards({ rt }: { rt: RtRef }) {
  const [items, setItems] = useState<{ symbol: string; h24: number }[]>([]);
  useEffect(() => {
    fetch("/api/trending")
      .then((r) => r.json())
      .then((j) => setItems(j.items ?? []))
      .catch(() => {});
  }, []);
  const refs = useRef<(THREE.Group | null)[]>([]);
  const screenMat = useMemo(() => new THREE.MeshBasicMaterial({ map: screenTexture(), toneMapped: false }), []);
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
            {/* steel mount, a thick dark housing, and a lit screen inside it */}
            <mesh position={[0, -2.7, -0.25]}>
              <boxGeometry args={[0.22, 4, 0.22]} />
              <meshStandardMaterial color="#15171d" metalness={0.85} roughness={0.3} />
            </mesh>
            <mesh>
              <boxGeometry args={[4.7, 2.55, 0.28]} />
              <meshStandardMaterial color="#0c0d11" metalness={0.7} roughness={0.35} envMapIntensity={1.3} />
            </mesh>
            <mesh position={[0, 0, 0.145]} material={screenMat}>
              <planeGeometry args={[4.45, 2.3]} />
            </mesh>
            <mesh position={[-2.05, 0, 0.15]}>
              <planeGeometry args={[0.06, 1.9]} />
              <meshBasicMaterial color={col} toneMapped={false} />
            </mesh>
            <Text font={FONT} fontSize={0.17} letterSpacing={0.12} position={[-1.85, 0.82, 0.16]} color="#7f8aa3" anchorX="left" anchorY="middle">
              TRENDING ON SOLANA
            </Text>
            <Text font={FONT} fontSize={0.66} position={[-1.85, 0.12, 0.16]} color="#f2f4f8" anchorX="left" anchorY="middle" maxWidth={3.9}>
              {it.symbol.toUpperCase()}
            </Text>
            <Text font={FONT} fontSize={0.4} position={[-1.85, -0.62, 0.16]} color={col} anchorX="left" anchorY="middle">
              {`${up ? "▲" : "▼"} ${Math.abs(it.h24).toFixed(1)}%  24H`}
            </Text>
            <Text font={FONT} fontSize={0.12} letterSpacing={0.1} position={[2.05, -0.92, 0.16]} color="#56607a" anchorX="right" anchorY="middle">
              LIVE · COINGECKO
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
        <Bloom intensity={0.7} luminanceThreshold={0.82} luminanceSmoothing={0.2} mipmapBlur />
        <Noise opacity={0.045} />
        <ChromaticAberration offset={offset} blendFunction={BlendFunction.NORMAL} radialModulation={false} modulationOffset={0} />
        <Vignette eskil={false} offset={0.28} darkness={0.85} />
      </EffectComposer>
    )
  );
}

export default function World({ rt, onStatus, lite = false }: { rt: RtRef; onStatus: (s: Status) => void; lite?: boolean }) {
  const gates = rt.current?.pack.gates.length ?? 0;
  return (
    <>
      <ambientLight intensity={0.08} />
      <hemisphereLight args={["#33415f", "#040406", 0.35]} />
      <directionalLight position={[-8, 12, -10]} intensity={0.9} color="#9fb6ff" />
      <Reflections />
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
      <Rain rt={rt} lite={lite} />
      <Embers rt={rt} />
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
