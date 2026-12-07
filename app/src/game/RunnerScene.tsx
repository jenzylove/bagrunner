"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { currentX, initialLane, LANE_WIDTH, laneName, steer, swipeDir, switchProgress, type LaneState } from "./lanes";

const SEGMENT = 8; // road tile length
const TILES = 24; // tiles kept ahead of the runner
const BUILDINGS = 160;
const START_SPEED = 14; // units per second
const MAX_SPEED = 26;

type Shared = { lane: LaneState; dist: number; speed: number; onLane?: (name: string) => void };

function useControls(shared: React.MutableRefObject<Shared>) {
  useEffect(() => {
    const go = (dir: -1 | 1) => {
      const s = shared.current;
      const before = s.lane.lane;
      s.lane = steer(s.lane, dir, performance.now());
      if (s.lane.lane !== before) s.onLane?.(laneName(s.lane.lane));
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") go(-1);
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") go(1);
    };
    let sx = 0, sy = 0;
    const onStart = (e: TouchEvent) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; };
    const onEnd = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      const d = swipeDir(t.clientX - sx, t.clientY - sy);
      if (d) go(d);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchend", onEnd);
    };
  }, [shared]);
}

function Road({ shared }: { shared: React.MutableRefObject<Shared> }) {
  const group = useRef<THREE.Group>(null);
  const lineMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff2bd6").multiplyScalar(2.2), toneMapped: false }), []);
  const edgeMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color("#22e4ff").multiplyScalar(2.5), toneMapped: false }), []);
  useFrame(() => {
    if (!group.current) return;
    group.current.position.z = shared.current.dist % SEGMENT;
  });
  return (
    <group ref={group}>
      {Array.from({ length: TILES }, (_, i) => (
        <group key={i} position={[0, 0, -i * SEGMENT]}>
          <mesh rotation-x={-Math.PI / 2} receiveShadow>
            <planeGeometry args={[LANE_WIDTH * 3 + 0.6, SEGMENT]} />
            <meshStandardMaterial color="#0b0a16" roughness={0.35} metalness={0.6} />
          </mesh>
          {[-0.5, 0.5].map((k) => (
            <mesh key={k} position={[k * LANE_WIDTH, 0.01, 0]} rotation-x={-Math.PI / 2} material={lineMat}>
              <planeGeometry args={[0.06, SEGMENT * 0.55]} />
            </mesh>
          ))}
          {[-1, 1].map((k) => (
            <mesh key={k} position={[k * (LANE_WIDTH * 1.5 + 0.3), 0.05, 0]} material={edgeMat}>
              <boxGeometry args={[0.12, 0.1, SEGMENT]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function City({ shared }: { shared: React.MutableRefObject<Shared> }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const span = TILES * SEGMENT;
  const data = useMemo(() => {
    const rnd = mulberry32(7);
    return Array.from({ length: BUILDINGS }, (_, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      return {
        x: side * (LANE_WIDTH * 1.5 + 3 + rnd() * 14),
        z: -rnd() * span,
        w: 1.5 + rnd() * 3,
        h: 3 + Math.pow(rnd(), 2) * 26,
        d: 1.5 + rnd() * 3,
        hue: rnd(),
      };
    });
  }, [span]);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  useEffect(() => {
    if (!mesh.current) return;
    data.forEach((b, i) => {
      color.setHSL(b.hue > 0.5 ? 0.86 : 0.52, 0.9, 0.06 + b.hue * 0.05);
      mesh.current!.setColorAt(i, color);
    });
    mesh.current.instanceColor!.needsUpdate = true;
  }, [data, color]);
  useFrame(() => {
    if (!mesh.current) return;
    const d = shared.current.dist;
    data.forEach((b, i) => {
      let z = b.z + (d % span);
      if (z > 10) z -= span;
      tmp.position.set(b.x, b.h / 2, z);
      tmp.scale.set(b.w, b.h, b.d);
      tmp.updateMatrix();
      mesh.current!.setMatrixAt(i, tmp.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, BUILDINGS]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.4} metalness={0.7} emissive="#1a0630" emissiveIntensity={0.6} />
    </instancedMesh>
  );
}

function Runner({ shared }: { shared: React.MutableRefObject<Shared> }) {
  const body = useRef<THREE.Group>(null);
  const prevX = useRef(0);
  const { camera } = useThree();
  useFrame((state, dt) => {
    const s = shared.current;
    s.speed = Math.min(MAX_SPEED, s.speed + dt * 0.25);
    s.dist += s.speed * dt;
    const now = performance.now();
    const x = currentX(s.lane, now);
    const vx = (x - prevX.current) / Math.max(dt, 1e-3);
    prevX.current = x;
    if (body.current) {
      body.current.position.x = x;
      body.current.position.y = 0.9 + Math.abs(Math.sin(state.clock.elapsedTime * 11)) * 0.12;
      body.current.rotation.z = THREE.MathUtils.lerp(body.current.rotation.z, -vx * 0.02, 0.3);
    }
    // camera follows with a lag and tilts into the switch
    const p = switchProgress(s.lane, now);
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, x * 0.6, 0.12);
    camera.position.y = 3.4;
    camera.position.z = 7.5;
    camera.rotation.z = THREE.MathUtils.lerp(camera.rotation.z, p < 1 ? -vx * 0.004 : 0, 0.15);
    camera.lookAt(x * 0.4, 1.2, -8);
  });
  return (
    <group ref={body}>
      <mesh castShadow>
        <capsuleGeometry args={[0.35, 0.8, 6, 12]} />
        <meshStandardMaterial color="#f4f1ff" emissive="#7a5cff" emissiveIntensity={0.8} />
      </mesh>
      <pointLight color="#9d7bff" intensity={6} distance={6} position={[0, 0.5, 0.5]} />
    </group>
  );
}

function Dump() {
  // Placeholder for the Blender colossus: a red glow behind the runner.
  return (
    <group position={[0, 4, 14]}>
      <mesh>
        <sphereGeometry args={[3.2, 24, 24]} />
        <meshBasicMaterial color={new THREE.Color("#ff2a2a").multiplyScalar(1.6)} toneMapped={false} transparent opacity={0.35} />
      </mesh>
      <pointLight color="#ff2a2a" intensity={40} distance={30} />
    </group>
  );
}

export default function RunnerScene({ onLane }: { onLane?: (name: string) => void }) {
  const shared = useRef<Shared>({ lane: initialLane(), dist: 0, speed: START_SPEED, onLane });
  shared.current.onLane = onLane;
  useControls(shared);
  return (
    <Canvas shadows dpr={[1, 1.75]} camera={{ fov: 62, position: [0, 3.4, 7.5] }} gl={{ antialias: false, powerPreference: "high-performance" }}>
      <color attach="background" args={["#05040c"]} />
      <fog attach="fog" args={["#0a0618", 18, 120]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[6, 12, 4]} intensity={0.6} color="#8fa8ff" castShadow />
      <Road shared={shared} />
      <City shared={shared} />
      <Runner shared={shared} />
      <Dump />
      <EffectComposer>
        <Bloom intensity={1.1} luminanceThreshold={0.55} mipmapBlur />
        <Vignette eskil={false} offset={0.25} darkness={0.75} />
      </EffectComposer>
    </Canvas>
  );
}

function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
