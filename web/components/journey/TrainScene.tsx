'use client';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { build } from '../machine/models';
import { FINISH, RAW, Studio } from '../machine/Scene';
import * as S from '../machine/shapes';
import type { Finish, Geo, Raw } from '../machine/shapes';

export type Trip = { at: number; wake: () => void };
type Props = { trip: RefObject<Trip>; stops: string[]; calm: boolean; onReady: () => void; onLost: () => void };

const { damp, clamp, lerp, smoothstep } = THREE.MathUtils;
const FOV = 26;
/** Distance of each coach behind the engine. The open cart with the student is always there. */
const CART = -3.15, COACH = [-5.95, -9.6, -13.25];
const SIDING = -2;

const solid = (raw: Raw) => build(raw).meshes.map(([f, g]): [Finish, Geo, THREE.MeshStandardMaterial] => [f, g, new THREE.MeshStandardMaterial({ ...FINISH[f], color: FINISH[f].color.clone() })]);
type Solid = ReturnType<typeof solid>;
const Meshes = ({ of }: { of: Solid }) => <>{of.map(([f, g, m]) => <mesh key={f} geometry={g} material={m} />)}</>;

function sign(text: string) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1f5c4a'; g.beginPath(); g.roundRect(0, 0, 1024, 256, 36); g.fill();
  g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.beginPath(); g.roundRect(18, 18, 988, 220, 24); g.stroke();
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `600 136px ${getComputedStyle(document.documentElement).getPropertyValue('--font-head') || 'Georgia'}, serif`;
  g.fillText(text, 512, 136);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function Train({ trip, stops, calm, onReady, onLost }: Props) {
  const { size, camera, gl, invalidate } = useThree();
  const world = useMemo(() => solid(S.railway()), []);
  const engine = useMemo(() => solid(S.engine()), []);
  const cart = useMemo(() => solid(S.cart()), []);
  const student = useMemo(() => solid(S.person()), []);
  const coaches = useMemo(() => [S.portfolioCoach, S.resumeCoach, S.linkedinCoach].map((c) => solid(c())), []);
  const wheels = useMemo(() => ({ big: solid(S.axle(0.44)), small: solid(S.axle(0.34)) }), []);
  const signs = useMemo(() => stops.map(sign), [stops]);
  const puffs = useMemo(() => new THREE.SphereGeometry(0.3, 16, 12), []);
  const train = useRef<THREE.Group>(null), walker = useRef<THREE.Group>(null), smoke = useRef<THREE.Group>(null);
  const joined = useRef<(THREE.Group | null)[]>([]);
  const axles = useRef(new Set<THREE.Group>());
  const started = useRef(false);
  const sim = useRef({ p: -1, join: [0, 0, 0], board: 0, speed: 0, length: 0 });

  useEffect(() => {
    trip.current.wake = invalidate;
    const lost = (e: Event) => { e.preventDefault(); onLost(); };
    gl.domElement.addEventListener('webglcontextlost', lost);
    return () => gl.domElement.removeEventListener('webglcontextlost', lost);
  }, [trip, invalidate, gl, onLost]);
  useEffect(() => () => {
    for (const [, g, m] of [world, engine, cart, student, ...coaches, wheels.big, wheels.small].flat()) { g.dispose(); m.dispose(); }
    for (const t of signs) t.dispose();
    puffs.dispose();
  }, [world, engine, cart, student, coaches, wheels, signs, puffs]);

  useFrame((state, delta) => {
    if (!train.current) return;
    const s = sim.current, dt = Math.min(delta, 0.05), W = size.width, H = size.height, target = trip.current.at;
    let moving = false;
    const go = (from: number, to: number, speed: number) => {
      const v = calm || !started.current ? to : damp(from, to, speed, dt);
      if (Math.abs(v - to) < 0.0005) return to;
      moving = true;
      return v;
    };
    const before = s.p;
    s.p = go(s.p < 0 ? target : s.p, target, 3.2);
    const x = s.p * S.STOP;
    s.speed = go(s.speed, before < 0 ? 0 : clamp(Math.abs(s.p - before) / dt, 0, 1), 5);
    train.current.position.x = x;
    for (const a of axles.current) a.rotation.z = -(x / a.userData.r);

    // A coach waits beside the line. When the train stops there it rolls in and gets its color.
    s.join.forEach((_, i) => {
      s.join[i] = go(s.join[i], s.p > i + 0.93 ? 1 : 0, 3.4);
      const j = s.join[i], g = joined.current[i];
      if (g) g.position.set(lerp((i + 1) * S.STOP + COACH[i], x + COACH[i], j), 0, SIDING * (1 - smoothstep(j, 0, 1)));
      for (const [f, , m] of coaches[i]) {
        m.color.lerpColors(RAW[f], FINISH[f].color, j);
        m.metalness = FINISH[f].metalness * j;
      }
    });
    // The student steps from beside the line into the cart.
    s.board = go(s.board, s.p > 0.02 ? 1 : 0, 6);
    walker.current?.position.set(lerp(-2.4, x + CART, s.board), lerp(-0.2, 0.7, s.board) + Math.sin(s.board * Math.PI) * 0.9, lerp(2.3, 0, s.board));

    smoke.current?.children.forEach((c, i, all) => {
      const t = (((x * 0.16 + i / all.length) % 1) + 1) % 1;
      c.position.set(x + 1.15 - t * 3.2, 2.7 + t * 1.5, 0);
      c.scale.setScalar((0.25 + t * 1.2) * s.speed);
    });

    // Follow the train and step back as it gets longer. Narrow screens look more from the front.
    const count = s.join.reduce((n, j) => n + j, 0);
    s.length = 6.4 + count * 3.65;
    const narrow = 1 - smoothstep(W / H, 1.1, 2.6), yaw = lerp(0.3, 0.72, narrow);
    const f = H / (2 * Math.tan((FOV * Math.PI) / 360));
    const wide = s.length * Math.cos(yaw) + 3.2;
    const dist = Math.max((wide * f) / W + s.length * Math.sin(yaw) * 0.5, (5.9 * f) / H) + 1.5;
    const cx = x + 2 - s.length / 2, cam = camera as THREE.PerspectiveCamera;
    cam.position.set(cx + Math.sin(yaw) * dist, 1.9 + dist * 0.17, Math.cos(yaw) * dist);
    cam.lookAt(cx, 1.75 + narrow * count * 0.4, 0);
    if (!started.current) { started.current = true; onReady(); state.invalidate(); }
    if (moving) state.invalidate();
  });

  const axle = (at: number, r: number) => (
    <group key={at} position={[at, r, 0]} userData={{ r }} ref={(g) => { if (!g) return; const set = axles.current; set.add(g); return () => { set.delete(g); }; }}>
      <Meshes of={r > 0.4 ? wheels.big : wheels.small} />
    </group>
  );
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[S.STOP * 2, -0.22, 0]}><planeGeometry args={[S.STOP * 4 + 160, 90]} /><meshBasicMaterial color="#dfe6d8" toneMapped={false} /></mesh>
      <Meshes of={world} />
      {signs.map((map, i) => <mesh key={i} position={[i * S.STOP - 2, 3.25, -4.8]}><planeGeometry args={[4.6, 1.15]} /><meshBasicMaterial map={map} transparent toneMapped={false} /></mesh>)}
      <group ref={train}>
        <Meshes of={engine} />
        {[-1.15, 0, 1.1].map((a) => axle(a, 0.44))}
        <group position-x={CART}><Meshes of={cart} />{[-0.5, 0.5].map((a) => axle(a, 0.34))}</group>
      </group>
      {coaches.map((c, i) => <group key={i} ref={(g) => { joined.current[i] = g; }}><Meshes of={c} />{[-1, 1].map((a) => axle(a, 0.34))}</group>)}
      <group ref={walker}><Meshes of={student} /></group>
      <group ref={smoke}>{[0, 1, 2, 3, 4].map((i) => <mesh key={i} geometry={puffs}><meshStandardMaterial color="#ffffff" roughness={1} /></mesh>)}</group>
    </>
  );
}

export default function TrainScene(props: Props) {
  return (
    <Canvas frameloop="demand" dpr={[1, window.innerWidth < 860 ? 1.5 : 2]} camera={{ fov: FOV, near: 1, far: 140, position: [0, 4, 20] }} gl={{ antialias: true, alpha: true, toneMapping: THREE.NeutralToneMapping }}>
      <fog attach="fog" args={['#e4eee9', 34, 90]} />
      <Studio />
      <Train {...props} />
    </Canvas>
  );
}
