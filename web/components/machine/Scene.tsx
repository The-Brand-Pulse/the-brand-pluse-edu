'use client';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, Line } from '@react-three/drei';
import * as THREE from 'three';
import { buildModel, type BuiltPart } from './models';
import type { Finish } from './shapes';

/** How far the visitor has turned the object away from its resting view. */
export type Turn = { yaw: number; pitch: number };

export type SceneProps = {
  role: string;
  /** 'show' presents the finished object. 'learn' shows progress, labels and the next part. */
  mode: 'show' | 'learn';
  /** Learned skills. While `revealed` is false every part is shown painted. */
  done?: string[];
  next?: string;
  revealed?: boolean;
  selected?: string | null;
  apart: boolean;
  running?: boolean;
  calm: boolean;
  turn: RefObject<Turn>;
  tags?: RefObject<HTMLDivElement | null>;
  onSelect?: (skill: string) => void;
  onReady?: () => void;
  onLost: () => void;
};

const FOV = 28;
const PANEL = 420;
const TILT = 0.12;
const { damp } = THREE.MathUtils;
const NONE: string[] = [];

type Paint = { color: THREE.Color; metalness: number; roughness: number };
export const FINISH: Record<Finish, Paint> = {
  steel: { color: new THREE.Color('#d4d5d7'), metalness: 0.92, roughness: 0.3 },
  green: { color: new THREE.Color('#1d6b52'), metalness: 0.2, roughness: 0.36 },
  dark: { color: new THREE.Color('#30343b'), metalness: 0.7, roughness: 0.45 },
  light: { color: new THREE.Color('#f0f1f2'), metalness: 0.05, roughness: 0.42 },
  copper: { color: new THREE.Color('#cf8a58'), metalness: 0.85, roughness: 0.34 },
  glow: { color: new THREE.Color('#b4ebd2'), metalness: 0, roughness: 0.5 },
};
// How a skill looks before it is learned: pale, with only a trace of its color.
const BARE = new THREE.Color('#dcd8cf');
export const RAW = Object.fromEntries((Object.keys(FINISH) as Finish[]).map((f) => [f, BARE.clone().lerp(FINISH[f].color, f === 'dark' ? 0.16 : 0.12)])) as Record<Finish, THREE.Color>;

function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const chipTexture = () => canvasTexture(256, (g) => {
  g.fillStyle = '#e4e0db';
  g.beginPath(); g.roundRect(4, 4, 248, 248, 26); g.fill();
  g.fillStyle = '#121b25';
  g.font = '700 150px Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('AI', 128, 138);
});
const shadowTexture = () => canvasTexture(128, (g) => {
  const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, 'rgba(40,30,20,.5)');
  fade.addColorStop(0.5, 'rgba(40,30,20,.18)');
  fade.addColorStop(1, 'rgba(40,30,20,0)');
  g.fillStyle = fade; g.fillRect(0, 0, 128, 128);
});

/** The next part to learn: its own shape in clear yellow with drawn edges. */
function Ghost({ part }: { part: BuiltPart }) {
  const points = useMemo(() => {
    const list: [number, number, number][] = [];
    for (const [, geometry] of part.meshes) {
      const edges = new THREE.EdgesGeometry(geometry, 38);
      const p = edges.attributes.position;
      for (let i = 0; i < p.count; i++) list.push([p.getX(i), p.getY(i), p.getZ(i)]);
      edges.dispose();
    }
    return list;
  }, [part]);
  return (
    <>
      {part.meshes.map(([finish, geometry]) => (
        <mesh key={finish} geometry={geometry} raycast={() => null}>
          <meshStandardMaterial color="#f7c600" transparent opacity={0.32} roughness={0.7} depthWrite={false} />
        </mesh>
      ))}
      <Line points={points} segments color="#e0ac00" lineWidth={1.6} raycast={() => null} />
    </>
  );
}

const corners = (box: THREE.Box3) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z));

function Machine({ role, mode, done = NONE, next, revealed = true, selected = null, apart, running = false, calm, turn, tags, onSelect, onReady, onLost }: SceneProps) {
  const { size, camera, gl, invalidate } = useThree();
  const learn = mode === 'learn';
  const upright = learn && size.width / size.height < 0.85;
  const model = useMemo(() => buildModel(role), [role]);
  /** Names stand in a column at the right. Only the long AI machine has them on top, when there is enough height. */
  const beside = upright || model.place !== 'full' || size.height < 500;
  const ai = useMemo(chipTexture, []);
  const shade = useMemo(shadowTexture, []);
  const tilt = useMemo(() => new THREE.Euler(...((upright && model.tall) || model.wide || [0, 0, 0])), [upright, model]);
  const sideways = upright && !!model.tall && model.tall[2] !== 0;
  const cornerSets = useMemo(() => model.parts.map((p) => corners(p.box)), [model]);
  const bodyCorners = useMemo(() => (model.bodyBox ? corners(model.bodyBox) : []), [model]);
  const materials = useMemo(() => model.parts.map((p) => new Map(p.meshes.map(([f]) => [f, new THREE.MeshStandardMaterial({ ...FINISH[f], color: FINISH[f].color.clone() })]))), [model]);
  const bodyMaterials = useMemo(() => new Map(model.body.map(([f]) => [f, new THREE.MeshStandardMaterial({ ...FINISH[f], color: FINISH[f].color.clone() })])), [model]);
  const spins = model.parts.some((p) => p.spin);

  const pose = useRef<THREE.Group>(null);
  const slots = useRef<(THREE.Group | null)[]>([]);
  const bodies = useRef<(THREE.Group | null)[]>([]);
  const chip = useRef<THREE.MeshBasicMaterial>(null);
  const floor = useRef<THREE.Mesh>(null);
  const labelWidth = useRef(170);
  const room = useRef({ top: 236, bottom: size.height - 94 });
  const started = useRef(false);
  const wasNext = useRef(revealed ? next : undefined);
  const sim = useRef({ apart: learn ? 0 : calm ? 0 : 0.8, speed: 0, time: 0, drift: 0, dist: 0, ox: 0, oy: 0, yaw: model.yaw, pitch: 0, floor: 0, body: 1, focus: new THREE.Vector3(), fit: model.parts.map((p): number => (!revealed || !learn || done.includes(p.skill) ? 1 : 0)), drop: model.parts.map((): number => 0) });
  const t = useMemo(() => ({ v: new THREE.Vector3(), m: new THREE.Matrix4(), e: new THREE.Euler(), min: new THREE.Vector3(), max: new THREE.Vector3(), aim: new THREE.Vector3(), inner: new THREE.Matrix4(), pts: Array.from({ length: 80 }, () => new THREE.Vector3()) }), []);

  useEffect(() => {
    if (!revealed) return;
    // The part that was the yellow outline drops in from above.
    if (wasNext.current && done.includes(wasNext.current)) sim.current.drop[model.parts.findIndex((p) => p.skill === wasNext.current)] = 1;
    wasNext.current = next;
  }, [done, next, revealed, model]);

  useEffect(() => {
    if (tags?.current) tags.current.dataset.side = beside ? 'right' : 'top';
    // Space between the heading and the controls, for phones.
    const page = tags?.current?.closest('.stage');
    const top = page?.querySelector('.intro')?.getBoundingClientRect().bottom;
    const bottom = page?.querySelector('.controls')?.getBoundingClientRect().top;
    if (page && top && bottom) {
      const offset = page.getBoundingClientRect().top;
      room.current = { top: top - offset + 14, bottom: Math.max(bottom - offset - 8, top - offset + 200) };
    }
    const names = tags?.current ? [...tags.current.querySelectorAll('button')].map((b) => b.offsetWidth) : [];
    if (names.length) labelWidth.current = Math.max(...names);
    invalidate();
  });

  useEffect(() => {
    const lost = (e: Event) => { e.preventDefault(); onLost(); };
    gl.domElement.addEventListener('webglcontextlost', lost);
    return () => gl.domElement.removeEventListener('webglcontextlost', lost);
  }, [gl, onLost]);

  useEffect(() => () => {
    for (const [, g] of [...model.parts.flatMap((p) => p.meshes), ...model.body]) g.dispose();
    for (const m of [...materials.flatMap((x) => [...x.values()]), ...bodyMaterials.values()]) m.dispose();
  }, [model, materials, bodyMaterials]);
  useEffect(() => () => { ai.dispose(); shade.dispose(); }, [ai, shade]);

  useFrame((state, delta) => {
    if (!pose.current) return;
    const s = sim.current, dt = Math.min(delta, 0.05), W = size.width, H = size.height;
    let moving = 0;
    const go = (from: number, to: number, speed: number) => {
      const value = calm ? to : damp(from, to, speed, dt);
      if (Math.abs(to - value) < 0.0006) return to;
      moving++;
      return value;
    };

    const goal = { yaw: model.yaw + turn.current.yaw, pitch: turn.current.pitch };
    s.apart = go(s.apart, apart ? 1 : 0, learn ? 4 : 5);
    s.yaw = go(s.yaw, goal.yaw, 9);
    s.pitch = go(s.pitch, goal.pitch, 9);
    s.speed = go(s.speed, running && !calm ? 1 : 0, 1.6);
    if (s.speed > 0) { moving++; s.time += dt; if (!spins) s.drift += dt * s.speed * 0.3; }
    if (!running) s.drift = go(s.drift % (Math.PI * 2), 0, 3);
    pose.current.rotation.set(s.pitch, s.yaw + s.drift, 0);
    pose.current.position.y = Math.sin(s.time * 1.6) * 0.07 * s.speed;

    model.parts.forEach((part, i) => {
      const slot = slots.current[i], body = bodies.current[i];
      if (!slot || !body) return;
      const painted = !learn || !revealed || done.includes(part.skill);
      s.fit[i] = go(s.fit[i], painted ? 1 : 0, 6);
      s.drop[i] = go(s.drop[i], 0, 5);
      slot.position.lerpVectors(part.at, part.out, s.apart);
      body.visible = !(learn && revealed && part.skill === next);
      // "Above" on the screen, whichever way the object is tilted.
      body.position.set(0, s.drop[i] * 2.6, 0).applyEuler(t.e.set(-tilt.x, -tilt.y, -tilt.z, 'ZYX'));
      body.scale.setScalar(1 - s.drop[i] * 0.35);
      if (part.spin) body.rotation[part.spin[0]] += part.spin[1] * s.speed * dt * 2.2;
      const paint = s.fit[i];
      for (const [f, m] of materials[i]) {
        m.color.lerpColors(RAW[f], FINISH[f].color, paint);
        m.metalness = FINISH[f].metalness * paint;
        m.roughness = 0.85 + (FINISH[f].roughness - 0.85) * paint;
        if (f === 'glow') { m.emissive.copy(FINISH.glow.color); m.emissiveIntensity = paint * (running ? 1.4 : 0.45); }
      }
      if (part.skill === 'prompting' && chip.current) chip.current.opacity = paint;
    });

    s.body = go(s.body, !learn || !revealed ? 1 : done.length / model.parts.length, 6);
    for (const [f, m] of bodyMaterials) {
      m.color.lerpColors(RAW[f], FINISH[f].color, s.body);
      m.metalness = FINISH[f].metalness * s.body;
    }

    // Corners of the subject after it has settled, in camera directions.
    const index = selected ? model.parts.findIndex((p) => p.skill === selected) : -1;
    t.inner.makeRotationFromEuler(tilt);
    const f = H / (2 * Math.tan((FOV * Math.PI) / 360));
    const measure = (yaw: number, pitch: number, aw: number, ah: number, grow: number, keep: boolean) => {
      t.m.makeRotationFromEuler(t.e.set(pitch, yaw, 0, 'XYZ')).multiply(t.inner);
      let n = 0;
      model.parts.forEach((p, i) => {
        if (index >= 0 && i !== index) return;
        for (const c of cornerSets[i]) t.pts[n++].copy(c).add(apart ? p.out : p.at).applyMatrix4(t.m);
      });
      if (index < 0) for (const c of bodyCorners) t.pts[n++].copy(c).applyMatrix4(t.m);
      t.min.setScalar(Infinity); t.max.setScalar(-Infinity);
      for (let i = 0; i < n; i++) { t.min.min(t.pts[i]); t.max.max(t.pts[i]); }
      const cx = (t.min.x + t.max.x) / 2, cy = (t.min.y + t.max.y) / 2, cz = (t.min.z + t.max.z) / 2;
      if (keep) t.aim.set(cx, cy, cz);
      let dist = 0;
      for (let i = 0; i < n; i++) {
        const p = t.pts[i], dz = p.z - cz, dy = Math.abs(p.y - cy) + Math.abs(dz) * TILT;
        dist = Math.max(dist, (Math.abs(p.x - cx) * 2 * f * grow) / aw + dz, (dy * 2 * f * grow) / ah + dz);
      }
      return dist;
    };

    const wide = W >= 860, flat = H < 500 && W > H;
    const rightLabels = learn && beside;
    let area: [number, number, number, number];
    if (!learn) area = [W * 0.04, H * 0.04, W * 0.92, H * 0.88];
    else if (index >= 0) area = flat ? [0, 20, W * 0.48, H - 40] : wide ? [0, 60, W - PANEL, H - 120] : [0, 16, W, H * 0.4 - 32];
    else if (upright) area = [10, room.current.top, W - 20 - (apart ? labelWidth.current + 28 : 0), room.current.bottom - room.current.top];
    else if (flat) area = [W * 0.4, 66, W * 0.58, H - 86];
    else if (model.place === 'full') area = [W * 0.02, H * 0.42, W * 0.96, H * 0.42];
    else area = wide ? [W * 0.36, 90, W * 0.61, H - 170] : [W * 0.03, H * 0.4, W * 0.94, H * 0.48];
    if (rightLabels && !upright && apart && index < 0) area[2] -= labelWidth.current + 20;
    const [ax, ay, aw, ah] = area;
    const grow = index >= 0 ? 1.45 : 1.04;
    const atRest = measure(model.yaw, 0, aw, ah, grow, false);
    const dist = Math.max(index >= 0 ? 6 : 0, atRest, measure(goal.yaw, goal.pitch, aw, ah, grow, true));
    const low = t.min.y;
    if (!s.dist) { s.dist = dist; s.ox = W / 2 - (ax + aw / 2); s.oy = H / 2 - (ay + ah / 2); s.focus.copy(t.aim); s.floor = low; }
    s.dist = go(s.dist, dist, 4.5);
    s.ox = go(s.ox, W / 2 - (ax + aw / 2), 4.5);
    s.oy = go(s.oy, H / 2 - (ay + ah / 2), 4.5);
    s.focus.set(go(s.focus.x, t.aim.x, 4.5), go(s.focus.y, t.aim.y, 4.5), go(s.focus.z, t.aim.z, 4.5));
    const cam = camera as THREE.PerspectiveCamera;
    cam.position.set(s.focus.x, s.focus.y + Math.sin(TILT) * s.dist, s.focus.z + Math.cos(TILT) * s.dist);
    cam.lookAt(s.focus);
    cam.setViewOffset(W, H, s.ox, s.oy, W, H);
    cam.updateMatrixWorld();

    if (floor.current) {
      if (index < 0) s.floor = go(s.floor, low - 0.35, 4.5);
      floor.current.visible = index < 0;
      floor.current.position.set(s.focus.x, s.floor, s.focus.z);
      floor.current.scale.set((t.max.x - t.min.x) * 1.25, Math.max(2.4, (t.max.z - t.min.z) * 0.9), 1);
    }

    // Labels are ordinary HTML buttons that follow the parts.
    const layer = tags?.current;
    if (layer && !selected) {
      pose.current.updateWorldMatrix(true, true);
      const items = model.parts.map((part, i) => {
        let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
        const world = slots.current[i]!.matrixWorld;
        for (const c of cornerSets[i]) {
          t.v.copy(c).applyMatrix4(world).project(cam);
          const x = ((t.v.x + 1) / 2) * W, y = ((1 - t.v.y) / 2) * H;
          left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
        }
        const el = layer.children[i] as HTMLElement, tag = el.firstElementChild as HTMLElement;
        let x = rightLabels ? left + (right - left) * 0.72 : (left + right) / 2, y = rightLabels ? (top + bottom) / 2 : top + (bottom - top) * 0.12;
        if (part.mark && rightLabels) {
          t.v.copy(part.mark).applyMatrix4(world).project(cam);
          x = ((t.v.x + 1) / 2) * W; y = ((1 - t.v.y) / 2) * H;
        }
        return { el, w: tag.offsetWidth, h: tag.offsetHeight, right, x, y, dx: 0, dy: 0 };
      });
      if (rightLabels) {
        items.sort((a, b) => a.y - b.y);
        const top = upright ? room.current.top : flat ? 10 : 70, bottom = upright ? room.current.bottom : flat ? H - 10 : H - 84;
        const step = Math.min(50, (bottom - top) / items.length);
        const widest = Math.max(...items.map((i) => i.w));
        const column = Math.min(Math.max(...items.map((i) => i.right)) + 22, W - widest - 8);
        let last = top - step / 2;
        const ys = items.map((item) => (last = Math.max(item.y, last + step)));
        // The column was only pushed down so far: move it back to the height of the object.
        const shift = ys.reduce((n, y, i) => n + y - items[i].y, 0) / ys.length;
        for (let i = 0; i < ys.length; i++) ys[i] = Math.max(ys[i] - shift, i ? ys[i - 1] + step : top + step / 2);
        let limit = bottom - step / 2;
        for (let i = ys.length - 1; i >= 0; i--) { ys[i] = Math.min(ys[i], limit); limit = ys[i] - step; }
        items.forEach((item, i) => { item.dx = column - item.x; item.dy = ys[i] - item.y; });
      } else {
        const placed: [number, number, number, number][] = [];
        items.sort((a, b) => a.y - b.y);
        for (const item of items) {
          let lift = 22;
          const x = Math.min(Math.max(item.x, item.w / 2 + 6), W - item.w / 2 - 6);
          const hits = () => placed.some(([l, tp, r, b]) => x - item.w / 2 < r + 6 && x + item.w / 2 > l - 6 && item.y - lift - item.h < b + 3 && item.y - lift > tp - 3);
          while (hits() && lift < 420) lift += 8;
          placed.push([x - item.w / 2, item.y - lift - item.h, x + item.w / 2, item.y - lift]);
          item.dx = x - item.x; item.dy = -lift;
        }
      }
      for (const { el, x, y, dx, dy } of items) {
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        el.style.setProperty('--dx', `${dx.toFixed(1)}px`);
        el.style.setProperty('--dy', `${dy.toFixed(1)}px`);
        el.style.setProperty('--len', `${Math.hypot(dx, dy).toFixed(1)}px`);
        el.style.setProperty('--turn', `${Math.atan2(dy, dx).toFixed(3)}rad`);
      }
      layer.dataset.ready = '';
    }
    if (!started.current) { started.current = true; onReady?.(); }
    if (moving) state.invalidate();
  });

  return (
    <>
      <mesh ref={floor} rotation-x={-Math.PI / 2} renderOrder={-1}>
        <planeGeometry />
        <meshBasicMaterial map={shade} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={pose}>
        <group rotation={tilt}>
          {model.body.map(([f, g]) => <mesh key={f} geometry={g} material={bodyMaterials.get(f)} raycast={() => null} />)}
          {model.parts.map((part, i) => {
            const center = part.box.getCenter(new THREE.Vector3()), span = part.box.getSize(new THREE.Vector3());
            return (
              <group key={part.skill} ref={(g) => { slots.current[i] = g; }}>
                <group ref={(g) => { bodies.current[i] = g; }}>
                  {part.meshes.map(([f, g]) => <mesh key={f} geometry={g} material={materials[i].get(f)} raycast={() => null} />)}
                  {part.skill === 'prompting' && (
                    <mesh position={[0, 0, 1.285]} rotation-z={sideways ? Math.PI / 2 : 0} raycast={() => null}>
                      <planeGeometry args={[0.86, 0.86]} />
                      <meshBasicMaterial ref={chip} map={ai} transparent toneMapped={false} />
                    </mesh>
                  )}
                </group>
                {learn && revealed && part.skill === next && <Ghost part={part} />}
                {onSelect && (
                  <mesh
                    position={center}
                    onClick={(e) => { if (e.delta < 8) { e.stopPropagation(); onSelect(part.skill); } }}
                    onPointerOver={(e) => { e.stopPropagation(); gl.domElement.style.cursor = 'pointer'; }}
                    onPointerOut={() => { gl.domElement.style.cursor = ''; }}
                  >
                    <boxGeometry args={[span.x, span.y, span.z]} />
                    <meshBasicMaterial visible={false} />
                  </mesh>
                )}
              </group>
            );
          })}
        </group>
      </group>
    </>
  );
}

/** The light for every 3D object on the site. */
export const Studio = () => (
  <>
    <Environment resolution={256} frames={1}>
      <color attach="background" args={['#a7abb0']} />
      <Lightformer form="rect" intensity={5} position={[0, 6, 2]} rotation-x={Math.PI / 2} scale={[14, 4, 1]} />
      <Lightformer form="rect" intensity={2.4} position={[-7, 1, 5]} target={[0, 0, 0]} scale={[3, 6, 1]} />
      <Lightformer form="rect" intensity={1.6} position={[7, 2, 4]} target={[0, 0, 0]} scale={[2, 6, 1]} />
      <Lightformer form="rect" intensity={0.15} color="#222" position={[0, -5, 0]} rotation-x={-Math.PI / 2} scale={[14, 6, 1]} />
    </Environment>
    <directionalLight position={[-4, 8, 7]} intensity={1.6} />
  </>
);

export default function Scene(props: SceneProps) {
  const small = window.innerWidth < 860;
  return (
    <Canvas frameloop="demand" dpr={[1, small ? 1.5 : 2]} camera={{ fov: FOV, near: 0.5, far: 160, position: [0, 0, 20] }} gl={{ antialias: true, alpha: true, toneMapping: THREE.NeutralToneMapping }}>
      <Studio />
      <Machine key={props.role} {...props} />
    </Canvas>
  );
}
