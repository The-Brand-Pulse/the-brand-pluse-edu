import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// One shape per skill. A skill looks the same in every role that uses it.
// Shapes face +z (or turn around x) and are centred near 0. models.ts puts them in place.
export type Finish = 'steel' | 'green' | 'dark' | 'light' | 'copper' | 'glow';
export type Geo = THREE.BufferGeometry;
export type Raw = Partial<Record<Finish, Geo[]>>;
type P3 = [number, number, number];

const TAU = Math.PI * 2;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Turned on a lathe: points are [position along x, radius]. */
function turn(points: [number, number][], segments = 48): Geo {
  return new THREE.LatheGeometry(points.map(([x, r]) => new THREE.Vector2(r, x)), segments).rotateZ(-Math.PI / 2);
}
function ring(x0: number, x1: number, outer: number, inner: number, bevel = 0.04): Geo {
  return turn([[x0, inner], [x0, outer - bevel], [x0 + bevel, outer], [x1 - bevel, outer], [x1, outer - bevel], [x1, inner], [x0, inner]]);
}
const toZ = (g: Geo) => g.rotateY(-Math.PI / 2);
const toY = (g: Geo) => g.rotateZ(Math.PI / 2);
const ringZ = (...a: Parameters<typeof ring>) => toZ(ring(...a));
const ringY = (...a: Parameters<typeof ring>) => toY(ring(...a));
const box = (w: number, h: number, d: number, bevel = 0.025): Geo => new RoundedBoxGeometry(w, h, d, 1, Math.min(bevel, w / 3, h / 3, d / 3));
const rod = (length: number, radius: number, sides = 14): Geo => new THREE.CylinderGeometry(radius, radius, length, sides).rotateZ(-Math.PI / 2);
const rodY = (length: number, radius: number, sides = 14): Geo => new THREE.CylinderGeometry(radius, radius, length, sides);
const rodZ = (length: number, radius: number, sides = 18): Geo => rodY(length, radius, sides).rotateX(Math.PI / 2);
const ball = (radius: number, x = 0, y = 0, z = 0): Geo => new THREE.SphereGeometry(radius, 20, 14).translate(x, y, z);
const pipe = (points: P3[], radius: number, steps = 40): Geo => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.2), steps, radius, radius > 0.1 ? 20 : 8);

/** A straight bar between two points. */
function bar(a: P3, b: P3, radius: number): Geo {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), dir = to.clone().sub(from);
  const g = rodY(dir.length(), radius, 10);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

function outline(w: number, h: number, r: number) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  s.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}
/** A flat plate with round corners. With `border` it becomes an open frame. */
function slab(w: number, h: number, d: number, r = 0.1, border = 0): Geo {
  const b = Math.min(0.03, d / 4);
  const shape = outline(w - 2 * b, h - 2 * b, Math.max(0.01, r - b));
  if (border) shape.holes.push(outline(w - 2 * border + 2 * b, h - 2 * border + 2 * b, Math.max(0.01, r - border + b)));
  return new THREE.ExtrudeGeometry(shape, { depth: d - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -(d - 2 * b) / 2);
}

/** Repeats a shape around x (around) or z (aroundZ). */
const around = (count: number, radius: number, make: () => Geo, x = 0, start = 0) => range(count).map((i) => make().translate(x, radius, 0).rotateX(start + (i / count) * TAU));
const aroundZ = (count: number, radius: number, make: () => Geo, start = 0) => range(count).map((i) => make().translate(0, radius, 0).rotateZ(start + (i / count) * TAU));
const gearZ = (r: number, depth: number, teeth: number, hole = r * 0.35): Geo[] => [ringZ(-depth / 2, depth / 2, r, hole, 0.02), ...aroundZ(teeth, r + 0.03, () => box((TAU * r) / teeth / 2, 0.14, depth * 0.9, 0.015))];
const move = (list: Geo[], x: number, y: number, z = 0) => list.map((g) => g.translate(x, y, z));

// ---------- Shared by several roles ----------

export function python(): Raw {
  return {
    steel: [
      ring(-0.98, -0.6, 0.34, 0.15), ring(-0.38, 0.32, 1.12, 0.5, 0.1), ring(0.82, 0.95, 0.5, 0.15),
      ...around(6, 1.1, () => box(0.4, 0.1, 0.26), -0.02),
    ],
    green: [ring(-0.88, -0.48, 0.99, 0.62, 0.07), turn([[0.34, 0.4], [0.34, 1], [0.46, 1.02], [0.84, 0.74], [0.84, 0.3]])],
    dark: [ring(-0.78, -0.45, 0.66, 0.1), ring(0.16, 0.22, 1.13, 1, 0.01), ...around(12, 0.5, () => box(0.12, 0.2, 0.07), -0.8)],
    glow: [ring(-0.48, -0.39, 1.03, 0.8, 0.02)],
  };
}

// Stacked discs, like the usual drawing of a database.
export function sql(): Raw {
  return {
    steel: [
      ring(-0.36, -0.06, 1.02, 0.3, 0.05), ring(0.58, 0.88, 1.02, 0.3, 0.05),
      ...around(6, 0.8, () => rod(1.9, 0.055), 0),
      ...around(6, 0.8, () => rod(0.08, 0.11, 6), -0.92), ...around(6, 0.8, () => rod(0.08, 0.11, 6), 0.92),
    ],
    green: [
      ring(-0.86, -0.46, 1.06, 0.3, 0.06), ring(0.06, 0.46, 1.06, 0.3, 0.06),
      ...around(16, 1.07, () => box(0.26, 0.14, 0.2), -0.66), ...around(16, 1.07, () => box(0.26, 0.14, 0.2), 0.26),
    ],
    dark: [rod(1.76, 0.88, 48)],
  };
}

export function prompting(): Raw {
  const pins: Geo[] = [];
  for (let i = 0; i < 8; i++) {
    const p = -0.385 + i * 0.11;
    pins.push(box(0.045, 0.16, 0.05, 0.01).translate(p, 0.62, 1.14), box(0.045, 0.16, 0.05, 0.01).translate(p, -0.62, 1.14));
    pins.push(box(0.16, 0.045, 0.05, 0.01).translate(0.62, p, 1.14), box(0.16, 0.045, 0.05, 0.01).translate(-0.62, p, 1.14));
  }
  const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const bolt = (r: number, l: number) => new THREE.CylinderGeometry(r, r, l, 6).rotateX(Math.PI / 2);
  return {
    steel: [
      ring(-1.2, -0.94, 0.9, 0.2, 0.05), ring(0.94, 1.2, 0.9, 0.2, 0.05),
      box(1.08, 1.08, 0.16, 0.05).translate(0, 0, 1.2), ...pins,
      ...corners.map(([a, b]) => bolt(0.09, 0.12).translate(a * 0.82, b * 0.82, 1.16)),
      ...corners.map(([a, b]) => bolt(0.09, 0.12).translate(a * 0.82, b * 0.82, -1.16)),
      ...corners.map(([a, b]) => rod(2.16, 0.075).translate(0, a * 1.08, b * 1.08)),
      rod(1.3, 0.07).translate(0, 1.36, 0), rod(1.3, 0.07).translate(0, -1.36, 0),
    ],
    green: [
      box(1.94, 2.2, 2.2, 0.16),
      ...[1, -1].flatMap((y) => [-0.55, 0.55].map((x) => box(0.22, 0.4, 0.42, 0.05).translate(x, y * 1.24, 0))),
    ],
    dark: [box(1.5, 1.5, 0.08, 0.03).translate(0, 0, 1.09), box(1.4, 1.4, 0.08, 0.03).translate(0, 0, -1.09), ring(-1.0, 1.0, 0.98, 0.2, 0.03)],
    glow: [box(1.26, 0.03, 0.03, 0.01).translate(0, 0.73, 1.13), box(1.26, 0.03, 0.03, 0.01).translate(0, -0.73, 1.13)],
  };
}

// A plug: pins on one side, a socket on the other.
export function apis(): Raw {
  return {
    steel: [
      ring(-0.5, -0.12, 0.96, 0.3, 0.05), ring(-0.04, 0.3, 0.9, 0.3, 0.05),
      ...around(20, 0.98, () => box(0.3, 0.16, 0.14), -0.31), ...around(8, 0.6, () => rod(0.4, 0.075), -0.66),
    ],
    green: [ring(0.38, 0.74, 1.1, 0.4, 0.06), ...around(8, 1.09, () => box(0.3, 0.16, 0.42), 0.56, 0.2)],
    dark: [ring(-0.56, 0.8, 0.8, 0.12, 0.03), ...around(8, 0.6, () => rod(0.08, 0.12), -0.54)],
    glow: [ring(0.31, 0.37, 0.98, 0.7, 0.015)],
  };
}

export function automation(): Raw {
  return {
    steel: [
      ring(-0.5, -0.24, 1.14, 0.4, 0.05), ring(0.8, 1, 0.42, 0.15),
      ...around(18, 0.72, () => box(0.34, 0.42, 0.05, 0.015), -0.66), ...around(6, 1.02, () => box(0.6, 0.08, 0.16), 0.22, 0.26),
    ],
    green: [
      turn([[-0.18, 0.4], [-0.18, 1.12], [-0.1, 1.18], [0.12, 1.16], [0.4, 1.02], [0.64, 0.78], [0.8, 0.5], [0.8, 0.3]]),
      ring(-0.9, -0.74, 0.52, 0.15),
    ],
    dark: [ring(-0.84, -0.4, 0.5, 0.12), ring(-0.26, -0.16, 1.08, 0.4, 0.02), ring(0.78, 0.86, 0.56, 0.2, 0.02)],
    glow: [ring(-0.225, -0.185, 1.13, 0.9, 0.01)],
  };
}

export const git = (): Raw => {
  const n: P3[] = [[-0.38, -0.5, 0.16], [-0.38, 0.1, 0.16], [-0.38, 0.55, 0.16], [0.38, 0.32, 0.16]];
  return { dark: [slab(1.5, 1.6, 0.16, 0.14)], steel: [bar(n[0], n[2], 0.05), pipe([[-0.38, -0.35, 0.16], [0.1, -0.1, 0.16], [0.38, 0.32, 0.16]], 0.05, 16)], green: [n[0], n[1], n[3]].map((p) => ball(0.17, ...p)), light: [ball(0.17, ...n[2])] };
};
export const linux = (): Raw => ({
  steel: [slab(1.9, 1.35, 0.3, 0.12, 0.1)], dark: [slab(1.76, 1.2, 0.2, 0.06)],
  green: [box(0.9, 0.14, 0.7).translate(0, -0.86, 0), box(0.24, 0.24, 0.2).translate(0, -0.72, 0)],
  glow: [box(0.38, 0.08, 0.04).rotateZ(-0.7).translate(-0.5, 0.2, 0.12), box(0.38, 0.08, 0.04).rotateZ(0.7).translate(-0.5, -0.03, 0.12), box(0.45, 0.07, 0.04).translate(0.08, -0.16, 0.12)],
});
export const docker = (): Raw => {
  const crate = (x: number, y: number) => [box(1.15, 0.52, 0.6, 0.02).translate(x, y, 0)];
  const ribs = (x: number, y: number) => range(7).map((i) => box(0.05, 0.44, 0.66, 0.01).translate(x - 0.45 + i * 0.15, y, 0));
  return { green: [...crate(-0.6, -0.28), ...ribs(-0.6, -0.28), ...crate(0, 0.27), ...ribs(0, 0.27)], light: [...crate(0.6, -0.28), ...ribs(0.6, -0.28)], steel: [box(2.45, 0.07, 0.7).translate(0, -0.58, 0)] };
};
export const networking = (): Raw => {
  const nodes: P3[] = [[0.9, 0, 0], [-0.9, 0, 0], [0.45, 0.72, 0.2], [-0.45, 0.72, -0.2], [0.45, -0.72, -0.2], [-0.45, -0.72, 0.2]];
  return { steel: [ball(0.36), ...nodes.map((p) => bar([0, 0, 0], p, 0.045))], green: nodes.map((p) => ball(0.2, ...p)), glow: [new THREE.TorusGeometry(0.46, 0.03, 8, 40)] };
};
export const html = (): Raw => ({
  green: [slab(4, 2.8, 0.24, 0.18, 0.13)],
  steel: [box(3.76, 0.36, 0.2).translate(0, 1.08, 0), box(3.7, 0.05, 0.1).translate(0, 0.42, 0), box(0.05, 1.7, 0.1).translate(-0.9, -0.42, 0), box(2.7, 0.05, 0.1).translate(0.45, -0.5, 0)],
  light: range(3).map((i) => rodZ(0.06, 0.07).translate(-1.65 + i * 0.24, 1.08, 0.12)),
});
export const css = (): Raw => ({
  light: [slab(3.6, 2.1, 0.1, 0.08), box(1.9, 0.13, 0.06).translate(0.55, 0.05, 0.09), box(1.4, 0.13, 0.06).translate(0.3, -0.2, 0.09)],
  green: [box(3.4, 0.4, 0.08).translate(0, 0.76, 0.06), box(0.75, 1.3, 0.08).translate(-1.3, -0.24, 0.06)],
  copper: [slab(0.8, 0.3, 0.08, 0.08).translate(0, -0.65, 0.08)], dark: [slab(0.8, 0.3, 0.08, 0.08).translate(1, -0.65, 0.08)],
});
export const javascript = (): Raw => ({ steel: move(gearZ(0.62, 0.22, 14), -0.58, 0.02), green: move(gearZ(0.46, 0.22, 10), 0.6, 0.42), copper: move(gearZ(0.38, 0.22, 9), 0.46, -0.58), dark: [rodZ(0.4, 0.13).translate(-0.58, 0.02, 0), rodZ(0.4, 0.1).translate(0.6, 0.42, 0), rodZ(0.4, 0.09).translate(0.46, -0.58, 0)] });
export const react = (): Raw => ({
  green: [slab(1.5, 1.25, 0.18, 0.12).translate(-0.92, 0.18, 0), slab(1.5, 0.5, 0.18, 0.12).translate(0.92, -0.2, 0)],
  light: [slab(1.5, 0.5, 0.18, 0.12).translate(0.92, 0.56, 0), slab(3.34, 0.36, 0.18, 0.1).translate(0, -0.82, 0)],
  glow: [box(0.9, 0.08, 0.04).translate(-0.92, 0.4, 0.1), box(0.6, 0.08, 0.04).translate(-1.07, 0.18, 0.1)], steel: [ringZ(0.08, 0.13, 0.15, 0.06, 0.01).translate(1.45, -0.2, 0)],
});
export const auth = (): Raw => ({ green: [slab(1.3, 1.05, 0.5, 0.16)], steel: [new THREE.TorusGeometry(0.4, 0.1, 12, 24, Math.PI).translate(0, 0.72, 0), rodY(0.3, 0.1).translate(-0.4, 0.6, 0), rodY(0.3, 0.1).translate(0.4, 0.6, 0)], light: [ringZ(0.23, 0.29, 0.32, 0, 0.02)], dark: [rodZ(0.08, 0.11).translate(0, 0.05, 0.28), box(0.1, 0.26, 0.08, 0.01).translate(0, -0.1, 0.28)] });
export const pandas = (): Raw => ({ light: [slab(1.9, 1.5, 0.14, 0.08)], green: [box(1.76, 0.24, 0.08).translate(0, 0.56, 0.08), ...[[0, 0], [2, 1], [1, 2]].map(([c, r]) => box(0.38, 0.2, 0.06, 0.01).translate(-0.65 + c * 0.435, 0.27 - r * 0.27, 0.09))], steel: range(16).filter((i) => ![0, 6, 9].includes(i)).map((i) => box(0.38, 0.2, 0.04, 0.01).translate(-0.65 + (i % 4) * 0.435, 0.27 - Math.floor(i / 4) * 0.27, 0.08)) });
export const statistics = (): Raw => {
  const h = (i: number) => 0.18 + 1.05 * Math.exp(-((i - 4) ** 2) / 6);
  return { dark: [box(2, 0.16, 0.6).translate(0, -0.7, 0)], green: range(9).map((i) => box(0.16, h(i), 0.36, 0.02).translate(-0.8 + i * 0.2, -0.62 + h(i) / 2, 0)), copper: [pipe(range(9).map((i): P3 => [-0.8 + i * 0.2, -0.5 + h(i), 0.1]), 0.035)] };
};
export const dataStory = (): Raw => ({ light: [slab(1.9, 1.3, 0.1, 0.08).translate(0, 0.15, 0)], steel: [bar([-0.55, -0.45, 0], [-0.75, -1.05, 0], 0.05), bar([0.55, -0.45, 0], [0.75, -1.05, 0], 0.05), bar([0, -0.4, -0.05], [0, -1, -0.5], 0.05)], green: [pipe([[-0.7, -0.2, 0.1], [-0.25, 0.05, 0.1], [0.1, -0.02, 0.1], [0.65, 0.55, 0.1]], 0.05, 24)], dark: [box(1.55, 0.05, 0.05).translate(0, -0.34, 0.08), box(0.05, 0.95, 0.05).translate(-0.78, 0.13, 0.08)], copper: [ball(0.12, 0.65, 0.55, 0.12)] });
export const machineLearning = (): Raw => {
  const a: P3[] = [-0.6, 0, 0.6].map((y) => [-0.85, y, 0]), b: P3[] = [-0.75, -0.25, 0.25, 0.75].map((y) => [0, y, 0.1]), c: P3[] = [-0.3, 0.3].map((y) => [0.85, y, 0]);
  return { steel: [...a.flatMap((p) => b.map((q) => bar(p, q, 0.022))), ...b.flatMap((p) => c.map((q) => bar(p, q, 0.022)))], green: a.map((p) => ball(0.18, ...p)), light: b.map((p) => ball(0.17, ...p)), copper: c.map((p) => ball(0.2, ...p)) };
};
export const terraform = (): Raw => ({ green: [box(0.62, 0.62, 0.62, 0.05).translate(-0.34, -0.33, 0.34), box(0.62, 0.62, 0.62, 0.05).translate(0.34, -0.33, -0.34)], steel: [box(0.62, 0.62, 0.62, 0.05).translate(0.34, -0.33, 0.34)], dark: [box(0.62, 0.62, 0.62, 0.05).translate(-0.34, -0.33, -0.34)], light: [box(0.62, 0.62, 0.62, 0.05).rotateY(0.4).translate(0, 0.33, 0)] });

// ---------- Web ----------
export const typescript = (): Raw => ({ steel: [slab(3.5, 2.2, 0.12, 0.06, 0.08), box(3.4, 0.07, 0.08).translate(0, 0, 0), box(0.07, 2.1, 0.08).translate(0.6, 0, 0)], green: [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => box(0.34, 0.34, 0.24, 0.04).translate(a * 1.7, b * 1.05, 0)), dark: [box(0.26, 0.26, 0.18).translate(0.6, 0, 0)] });
export const webQuality = (): Raw => ({ steel: [ringZ(-0.12, 0.12, 0.85, 0.7, 0.03)], glow: [ringZ(-0.05, 0.05, 0.71, 0.66, 0.01)], green: [rod(1.1, 0.13).translate(1.5, 0, 0).rotateZ(-Math.PI / 4)], dark: [rod(0.24, 0.16).translate(0.95, 0, 0).rotateZ(-Math.PI / 4), ...aroundZ(16, 0.77, () => box(0.03, 0.09, 0.03, 0.005).translate(0, 0, 0.13))] });
export const nodejs = (): Raw => ({ green: [rodZ(0.55, 0.85, 6)], steel: [ringZ(0.25, 0.33, 0.6, 0.45, 0.02), ...aroundZ(6, 0.62, () => rodZ(0.62, 0.05, 8), Math.PI / 6)], dark: [rodZ(0.6, 0.45, 6)], glow: [rodZ(0.64, 0.17, 6)] });
export const caching = (): Raw => ({ dark: [box(2.6, 0.16, 1.4).translate(0, -0.24, 0)], light: range(12).filter((i) => i % 3 !== 1).map((i) => box(0.09, 0.44, 1.3, 0.02).translate(-1.15 + i * 0.21, 0.04, 0)), green: range(12).filter((i) => i % 3 === 1).map((i) => box(0.09, 0.5, 1.34, 0.02).translate(-1.15 + i * 0.21, 0.07, 0)), glow: [box(2.4, 0.04, 0.03, 0.01).translate(0, -0.24, 0.71)] });
export const deployment = (): Raw => ({ steel: [box(6, 0.2, 2.8, 0.05)], green: [box(6.2, 0.12, 3, 0.04).translate(0, -0.15, 0)], glow: [box(5.4, 0.03, 0.05, 0.01).translate(0, 0.11, 1.2), box(5.4, 0.03, 0.05, 0.01).translate(0, 0.11, -1.2)], dark: range(5).map((i) => box(0.6, 0.04, 0.18, 0.01).translate(-1.6 + i * 0.8, 0.11, 0.95)) });

// ---------- Phone ----------
export const mobileUi = (): Raw => ({ dark: [slab(1.86, 3.76, 0.08, 0.26)], green: [slab(1.5, 0.75, 0.05, 0.1).translate(0, 1.1, 0.06), slab(0.45, 0.45, 0.05, 0.1).translate(-0.52, 0.32, 0.06), slab(0.45, 0.45, 0.05, 0.1).translate(-0.52, -0.95, 0.06)], light: [slab(0.45, 0.45, 0.05, 0.1).translate(-0.52, -0.32, 0.06), ...[0.4, 0.22, -0.24, -0.42, -0.87, -1.05].map((y, i) => box(i % 2 ? 0.6 : 0.88, 0.08, 0.04, 0.01).translate(i % 2 ? 0.1 : 0.24, y, 0.06))], glow: [box(0.6, 0.05, 0.04, 0.01).translate(0, -1.68, 0.06)] });
export const reactNative = (): Raw => ({ steel: [slab(2.06, 3.96, 0.36, 0.34, 0.1)], green: [box(0.07, 0.6, 0.16).translate(1.04, 0.6, 0), box(0.07, 0.35, 0.16).translate(-1.04, 0.9, 0), box(0.07, 0.35, 0.16).translate(-1.04, 0.45, 0)], dark: [box(0.4, 0.05, 0.12).translate(0, -1.94, 0), box(1.86, 0.08, 0.1).translate(0, -0.9, 0), box(1.86, 0.08, 0.1).translate(0, 1.1, 0)] });
export const deviceFeatures = (): Raw => {
  const l: [number, number][] = [[-0.22, 0.24], [-0.22, -0.24], [0.25, 0]];
  return { dark: [slab(1.1, 1.1, 0.16, 0.24), ...l.map(([x, y]) => rodZ(0.2, 0.12).translate(x, y, 0.06))], steel: l.map(([x, y]) => ringZ(0.04, 0.2, 0.21, 0.12, 0.02).translate(x, y, 0)), light: [rodZ(0.06, 0.07).translate(0.26, 0.36, 0.08)], copper: [rodZ(0.06, 0.05).translate(0.26, -0.36, 0.08)], glow: l.map(([x, y]) => rodZ(0.02, 0.05).translate(x, y, 0.17)) };
};
export const appData = (): Raw => ({ green: [slab(1.1, 2, 0.2, 0.1)], light: [slab(0.8, 0.7, 0.04, 0.06).translate(0, 0.3, 0.11)], copper: [-0.2, 0, 0.2].map((x) => box(0.1, 0.16, 0.08, 0.01).translate(x, 1.04, 0)), dark: [box(0.5, 0.1, 0.04, 0.01).translate(0, 0.38, 0.14), box(0.3, 0.1, 0.04, 0.01).translate(-0.1, 0.18, 0.14)], glow: range(4).map((i) => box(0.12, 0.26, 0.04, 0.01).translate(-0.3 + i * 0.2, -0.55, 0.11)) });
export const appRelease = (): Raw => ({ green: [slab(2.06, 3.96, 0.12, 0.34)], steel: [ringZ(0.05, 0.1, 0.52, 0.44, 0.01)], light: [box(0.1, 0.5, 0.06, 0.01).translate(0, 0, 0.08), box(0.34, 0.1, 0.06, 0.01).rotateZ(0.8).translate(-0.1, 0.17, 0.08), box(0.34, 0.1, 0.06, 0.01).rotateZ(-0.8).translate(0.1, 0.17, 0.08)] });

// ---------- Game controller ----------
export const csharp = (): Raw => ({ dark: [slab(1.7, 0.9, 0.12, 0.08)], steel: [box(0.55, 0.5, 0.14).translate(-0.35, 0, 0.1)], copper: [...range(4).map((i) => box(0.6, 0.03, 0.03, 0.005).translate(0.3, -0.24 + i * 0.16, 0.07)), box(0.14, 0.3, 0.08, 0.01).translate(0.7, 0, 0.08)], glow: [box(0.2, 0.04, 0.03, 0.005).translate(-0.35, 0, 0.18)] });
export const unity = (): Raw => ({ green: [slab(4.3, 1.7, 0.66, 0.8), ...[-1, 1].map((s) => new THREE.CapsuleGeometry(0.62, 0.7, 6, 20).scale(1, 1, 0.62).rotateZ(s * 0.42).translate(s * 1.72, -0.78, -0.04))], dark: [slab(1.1, 0.42, 0.04, 0.1).translate(0, 0.42, 0.34)], glow: [box(0.7, 0.04, 0.03, 0.01).translate(0, 0.42, 0.37)] });
export const gameMaths = (): Raw => ({ dark: [box(0.75, 0.24, 0.16, 0.04).translate(-1.4, 0.3, 0), box(0.24, 0.75, 0.16, 0.04).translate(-1.4, 0.3, 0), ...[-0.62, 0.62].map((x) => rodZ(0.3, 0.13).translate(x, -0.4, 0.06))], steel: [-0.62, 0.62].map((x) => ringZ(-0.06, 0.03, 0.4, 0.2, 0.02).translate(x, -0.4, 0)), copper: [-0.62, 0.62].map((x) => ringZ(0.18, 0.3, 0.3, 0, 0.05).translate(x, -0.4, 0)) });
export const gameGraphics = (): Raw => ({ steel: [ringZ(-0.05, 0, 0.62, 0, 0.02)], copper: [rodZ(0.2, 0.15).translate(0, 0.34, 0.06)], light: [rodZ(0.2, 0.15).translate(0.34, 0, 0.06)], glow: [rodZ(0.2, 0.15).translate(-0.34, 0, 0.06)], green: [rodZ(0.2, 0.15).translate(0, -0.34, 0.06)] });
export const gameAudio = (): Raw => ({ steel: [ringZ(-0.1, 0.06, 0.55, 0.44, 0.03)], dark: [toZ(turn([[-0.1, 0.02], [-0.06, 0.16], [0.03, 0.46]])), rodZ(0.06, 0.45).translate(0, 0, -0.1)], copper: [ball(0.15, 0, 0, -0.03)], light: aroundZ(8, 0.5, () => rodZ(0.18, 0.025, 6)) });
export const gameDesign = (): Raw => ({ steel: [-1, 1].map((s) => slab(1.15, 0.34, 0.5, 0.14).rotateZ(-s * 0.12).translate(s * 1.4, 0, 0)), dark: [-1, 1].map((s) => slab(0.9, 0.34, 0.4, 0.14).rotateZ(-s * 0.12).translate(s * 1.4, 0.06, -0.42)), copper: [box(0.5, 0.1, 0.16, 0.03)] });

// ---------- Circuit board ----------
const legs = (n: number, w: number, y: number) => range(n).map((i) => box(0.05, 0.16, 0.05, 0.01).translate(-w / 2 + ((i + 0.5) * w) / n, y, -0.03));
export const electronics = (): Raw => ({
  green: [slab(4.8, 3.2, 0.14, 0.16)],
  copper: [...range(7).map((i) => box(1.5, 0.03, 0.02, 0.004).translate(-1.3, -0.3 + i * 0.1, 0.08)), ...range(6).map((i) => box(0.03, 0.9, 0.02, 0.004).translate(-0.25 + i * 0.1, -1, 0.08)), ...range(6).map((i) => box(1.1, 0.03, 0.02, 0.004).translate(1.2, 0.1 + i * 0.1, 0.08)), ...[[2.2, 1.4], [-2.2, 1.4], [2.2, -1.4], [-2.2, -1.4]].map(([x, y]) => ringZ(0.06, 0.09, 0.14, 0.07, 0.01).translate(x, y, 0))],
  steel: [[-1.95, 0.85], [-1.55, 0.85], [-1.95, 0.45]].map(([x, y]) => rodZ(0.4, 0.15).translate(x, y, 0.27)),
  light: range(6).map((i) => box(0.18, 0.09, 0.08, 0.01).translate(0.9 + (i % 3) * 0.32, 1.25 - Math.floor(i / 3) * 0.2, 0.1)), dark: range(4).map((i) => box(0.2, 0.12, 0.1, 0.01).translate(-2 + i * 0.32, -1.3, 0.11)),
});
export const c = (): Raw => ({ dark: [box(1.1, 0.66, 0.18, 0.03)], steel: [...legs(8, 1.05, 0.38), ...legs(8, 1.05, -0.38)], light: [rodZ(0.02, 0.05).translate(-0.4, 0.18, 0.1), box(0.5, 0.06, 0.02, 0.005).translate(0.1, 0, 0.1)] });
export const microcontrollers = (): Raw => ({ dark: [box(1.35, 1.35, 0.22, 0.04)], steel: [...legs(10, 1.25, 0.73), ...legs(10, 1.25, -0.73), ...legs(10, 1.25, 0.73).map((g) => g.rotateZ(Math.PI / 2)), ...legs(10, 1.25, -0.73).map((g) => g.rotateZ(Math.PI / 2)), slab(0.8, 0.8, 0.06, 0.06).translate(0, 0, 0.13)], glow: [box(0.4, 0.05, 0.02, 0.005).translate(0, 0, 0.17)] });
export const sensors = (): Raw => ({ steel: [ringZ(-0.08, 0.1, 0.42, 0.3, 0.03)], light: [new THREE.SphereGeometry(0.32, 24, 12, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(0, 0, 0.05)], copper: range(5).map((i) => new THREE.TorusGeometry(0.12, 0.025, 8, 20).translate(0.68, 0, i * 0.08)), dark: [rodZ(0.6, 0.05).translate(0.68, 0, 0.15), box(1.4, 0.3, 0.08).translate(0.25, 0, -0.08)] });
export const protocols = (): Raw => ({ light: [box(1.5, 0.3, 0.26, 0.03)], copper: range(16).map((i) => box(0.05, 0.05, 0.5, 0.01).translate(-0.62 + (i % 8) * 0.178, i < 8 ? 0.07 : -0.07, 0.2)), steel: [slab(0.5, 0.3, 0.55, 0.06, 0.05).rotateX(Math.PI / 2).translate(1.15, 0, 0.05)], dark: [box(0.3, 0.3, 0.06).translate(1.15, 0, 0.05)] });
export const rtos = (): Raw => ({ steel: [ringZ(-0.1, 0.12, 0.5, 0.42, 0.03)], light: [rodZ(0.12, 0.43, 32)], dark: [box(0.05, 0.3, 0.03, 0.01).translate(0, 0.12, 0.09), box(0.22, 0.05, 0.03, 0.01).translate(0.09, 0, 0.09), ...aroundZ(12, 0.35, () => box(0.02, 0.07, 0.02, 0.004).translate(0, 0, 0.07))], copper: [rodZ(0.06, 0.05).translate(0, 0, 0.09)] });

// ---------- Data ----------
export const excel = (): Raw => ({ dark: [slab(1.95, 1.5, 0.16, 0.1)], light: [box(1.78, 1.32, 0.04, 0.01).translate(0, 0, 0.09)], green: [box(1.76, 0.18, 0.03, 0.005).translate(0, 0.56, 0.12), box(0.32, 0.7, 0.03, 0.005).translate(0.08, -0.05, 0.12)], steel: [...range(5).map((i) => box(1.76, 0.02, 0.02, 0.004).translate(0, 0.3 - i * 0.2, 0.12)), ...range(4).map((i) => box(0.02, 1.3, 0.02, 0.004).translate(-0.48 + i * 0.36, 0, 0.12))] });
export const powerBi = (): Raw => ({ dark: [slab(3.2, 2.1, 0.18, 0.12)], green: range(5).map((i) => box(0.2, 0.35 + i * 0.19, 0.12, 0.02).translate(-1.25 + i * 0.27, -0.75 + (0.35 + i * 0.19) / 2, 0.14)), copper: [toZ(ring(0.08, 0.2, 0.42, 0.25, 0.02)).translate(0.85, -0.32, 0)], light: [0, 1, 2].map((i) => slab(0.85, 0.36, 0.06, 0.06).translate(-1 + i, 0.72, 0.11)), glow: [pipe([[-1.3, 0.2, 0.14], [-0.8, 0.32, 0.14], [-0.4, 0.26, 0.14], [0.05, 0.45, 0.14]], 0.025, 20)], steel: [box(1.55, 0.03, 0.04, 0.01).translate(-0.7, -0.78, 0.12)] });
export const experiments = (): Raw => ({ dark: [box(1.9, 0.14, 1.5, 0.04).translate(0, -0.75, 0)], light: [box(1.1, 0.04, 0.5, 0.01).translate(0, -0.65, 0)], copper: [box(0.24, 0.05, 0.24, 0.01).translate(0, -0.63, 0)], steel: [ringY(0.42, 0.62, 0.5, 0, 0.05), ...[-0.32, 0, 0.32].map((x) => rodY(0.55, 0.13).rotateZ(x * 0.9).translate(x, 0.15, 0))], green: [-0.32, 0, 0.32].map((x) => rodY(0.14, 0.145).rotateZ(x * 0.9).translate(x * 0.9, 0.24, 0)) });
export const dataModelling = (): Raw => {
  const o: P3[] = [[-0.75, 0.5, 0.2], [0.75, 0.5, 0.2], [-0.75, -0.5, 0.2], [0.75, -0.5, 0.2]];
  return { light: [slab(2.2, 1.6, 0.1, 0.1)], green: [box(0.55, 0.42, 0.24, 0.04).translate(0, 0, 0.2)], steel: o.map((p) => box(0.45, 0.32, 0.2, 0.03).translate(...p)), copper: o.map((p) => bar([0, 0, 0.16], [p[0], p[1], 0.16], 0.03)) };
};
export const pipelines = (): Raw => {
  const path: P3[] = [[-2.6, 0.9, 0], [-2.6, 0, 0], [-1.9, -0.3, 0], [0, -0.3, 0], [1.6, -0.3, 0], [2.3, 0, 0], [2.3, 0.6, 0]];
  return { steel: [pipe(path, 0.2, 70)], green: [...[-1.5, -0.4, 0.9].map((x) => ring(-0.08, 0.08, 0.32, 0.1, 0.03).translate(x, -0.3, 0)), ringY(-0.08, 0.08, 0.32, 0.1, 0.03).translate(-2.6, 0.75, 0), ringY(-0.08, 0.08, 0.32, 0.1, 0.03).translate(2.3, 0.45, 0)], copper: [new THREE.TorusGeometry(0.3, 0.05, 8, 24).translate(0.25, 0.25, 0), rodY(0.5, 0.05).translate(0.25, 0, 0), rod(0.55, 0.035).translate(0.25, 0.25, 0)], dark: [ball(0.27, 0.25, -0.3, 0)] };
};
export const spark = (): Raw => ({ dark: [box(2, 0.2, 0.8).translate(0, -0.8, 0)], steel: [-0.62, 0, 0.62].map((x) => ringY(-0.7, 0.45, 0.26, 0, 0.05).translate(x, 0, 0)), green: [-0.62, 0, 0.62].flatMap((x) => [ringY(-0.5, -0.35, 0.3, 0.1, 0.03).translate(x, 0, 0), ringY(0.1, 0.25, 0.3, 0.1, 0.03).translate(x, 0, 0)]), copper: [pipe([[-0.62, 0.45, 0], [-0.3, 0.75, 0], [0, 0.45, 0]], 0.05, 20), pipe([[0, 0.45, 0], [0.3, 0.75, 0], [0.62, 0.45, 0]], 0.05, 20)], glow: [-0.62, 0, 0.62].map((x) => ringY(-0.18, -0.08, 0.275, 0.1, 0.01).translate(x, 0, 0)) });
export const cloudData = (): Raw => ({ light: [toY(turn([[-1.3, 0], [-1.3, 1.05], [0.95, 1.05], [1.2, 0.8], [1.35, 0.3], [1.38, 0]]))], green: [-0.9, 0.1, 0.85].map((y) => ringY(y, y + 0.16, 1.1, 0.9, 0.03)), steel: [bar([-0.17, -1.3, 1.16], [-0.17, 1, 1.16], 0.03), bar([0.17, -1.3, 1.16], [0.17, 1, 1.16], 0.03), ...range(9).map((i) => rod(0.34, 0.025, 8).translate(0, -1.1 + i * 0.25, 1.16)), ringY(1.3, 1.5, 0.2, 0, 0.03)], dark: [ringY(-1.45, -1.28, 1.15, 0, 0.03)] });

// ---------- Machine learning and AI ----------
export const maths = (): Raw => ({ steel: [ring(-0.16, 0.16, 1.3, 1.08, 0.05), ...around(24, 1.31, () => box(0.26, 0.1, 0.14, 0.015))], green: around(5, 0.62, () => box(0.14, 1, 0.24, 0.03)), dark: [ring(-0.25, 0.25, 0.32, 0.1, 0.04)], copper: [ring(-0.29, 0.29, 0.16, 0.05, 0.02)] });
export const deepLearning = (): Raw => ({ green: [box(2.8, 1.15, 1.5, 0.1).translate(0, -0.35, 0)], steel: range(4).flatMap((i) => [0, 1, 2, 3].map((k) => ringY(0.26 + k * 0.15, 0.35 + k * 0.15, 0.32, 0.1, 0.02).translate(-1.02 + i * 0.68, 0, 0))), dark: [...range(4).map((i) => rodY(0.75, 0.24).translate(-1.02 + i * 0.68, 0.45, 0)), box(2.4, 0.5, 0.06).translate(0, -0.35, 0.75)], glow: range(4).map((i) => box(0.4, 0.06, 0.04, 0.01).translate(-0.9 + i * 0.6, -0.35, 0.79)), copper: range(4).map((i) => rodY(0.2, 0.08).translate(-1.02 + i * 0.68, 0.9, 0)) });
export const mlops = (): Raw => ({ steel: [ring(-0.6, 0.5, 0.95, 0.8, 0.06)], dark: [...around(14, 0.5, () => box(0.1, 0.56, 0.2, 0.01).rotateY(0.5), 0.3), rod(0.8, 0.22)], green: [turn([[0.35, 0.24], [0.5, 0.2], [0.68, 0.08], [0.72, 0]]), ring(-0.25, 0.05, 1, 0.85, 0.05)], glow: [ring(-0.4, -0.34, 0.97, 0.8, 0.01)] });
export const rag = (): Raw => ({ steel: [ring(-0.72, -0.56, 0.95, 0.2, 0.05), ring(0.56, 0.72, 0.95, 0.2, 0.05)], light: around(12, 0.72, () => box(1, 0.62, 0.05, 0.015)), green: around(12, 1.08, () => box(1.05, 0.12, 0.1, 0.02)), dark: [rod(1.4, 0.4)] });
export const agents = (): Raw => {
  const small = (i: number) => gearZ(0.27, 0.42, 9, 0.08).map((g) => g.rotateY(Math.PI / 2).translate(0, 0.68, 0).rotateX((i / 5) * TAU));
  return { green: [ring(-0.42, 0.42, 1.18, 1.02, 0.06)], steel: range(5).flatMap(small), copper: [ring(-0.3, 0.3, 0.36, 0.1, 0.03), ...around(10, 0.37, () => box(0.5, 0.1, 0.1, 0.015))], dark: [ring(0.24, 0.34, 1.03, 0.1, 0.02)], glow: [ring(-0.44, -0.4, 1.1, 1.05, 0.01)] };
};
export const evals = (): Raw => ({ steel: [ring(-0.42, 0.42, 1, 0.3, 0.06)], dark: around(30, 1, () => box(0.4, 0.03, 0.03, 0.006), -0.1), glow: [ring(0.24, 0.3, 1.02, 0.9, 0.01)], green: around(3, 1.08, () => box(0.95, 0.24, 0.5, 0.05)), copper: around(3, 1.22, () => rodY(0.1, 0.1, 6)) });

// ---------- Rocket ----------
export const cicd = (): Raw => ({ steel: [ringY(-0.1, 0.7, 0.78, 0.2, 0.06), ...[0, 1, 2].map((i) => toY(turn([[-0.75, 0.34], [-0.4, 0.24], [-0.1, 0.14], [-0.1, 0], [-0.4, 0.18], [-0.75, 0.3]], 20)).translate(0, 0, 0.36).rotateY((i / 3) * TAU))], green: range(4).map((i) => { const s = new THREE.Shape(); s.moveTo(0.72, 0.65).lineTo(1.5, -0.35).lineTo(1.5, -0.8).lineTo(0.72, -0.1).closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }).translate(0, 0, -0.04).rotateY((i / 4) * TAU + 0.5); }), glow: [0, 1, 2].map((i) => toY(turn([[-0.62, 0], [-0.6, 0.26], [-0.55, 0]], 20)).translate(0, 0, 0.36).rotateY((i / 3) * TAU)) });
export const kubernetes = (): Raw => ({ light: [ringY(-0.9, 0.9, 0.76, 0.1, 0.03)], steel: [ringY(-0.95, -0.82, 0.79, 0.3, 0.02), ringY(0.82, 0.95, 0.79, 0.3, 0.02)], green: [ringZ(-0.05, 0.05, 0.4, 0.31, 0.02).translate(0, 0, 0.78), ...aroundZ(7, 0.26, () => box(0.06, 0.5, 0.07, 0.01)).map((g) => g.translate(0, 0, 0.78)), rodZ(0.12, 0.1).translate(0, 0, 0.78)] });
export const monitoring = (): Raw => ({ green: [toY(turn([[-0.6, 0.2], [-0.6, 0.77], [-0.2, 0.74], [0.3, 0.55], [0.75, 0.26], [1, 0.06], [1.02, 0]]))], steel: [ringY(-0.68, -0.56, 0.79, 0.3, 0.02), ringZ(0.6, 0.78, 0.26, 0.17, 0.03).translate(0, -0.18, 0), rodY(0.4, 0.025).translate(0, 1.18, 0)], glow: [rodZ(0.1, 0.18).translate(0, -0.18, 0.7)], copper: [ball(0.06, 0, 1.4, 0)] });

// ---------- Satellite ----------
export const cloudCore = (): Raw => ({ copper: [box(1.4, 1.7, 1.3, 0.08)], steel: [[1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([a, b]) => [box(0.1, 1.8, 0.1).translate(a * 0.7, 0, b * 0.65)]), dark: [box(0.9, 0.7, 0.06).translate(0, -0.35, 0.66), ...range(4).map((i) => box(0.8, 0.05, 0.05, 0.01).translate(0, 0.2 + i * 0.13, 0.66))], glow: [box(0.5, 0.06, 0.04, 0.01).translate(0, -0.35, 0.7)] });
export const cloudCost = (): Raw => ({ green: [-1, 1].map((s) => slab(2.3, 1.2, 0.07, 0.04).translate(s * 2.1, 0, 0)), steel: [-1, 1].flatMap((s) => [rod(0.6, 0.06).translate(s * 0.85, 0, 0), slab(2.38, 1.28, 0.09, 0.05, 0.06).translate(s * 2.1, 0, 0), ...range(4).map((i) => box(0.025, 1.16, 0.09, 0.005).translate(s * 2.1 - 0.69 + i * 0.46, 0, 0)), ...[-0.2, 0.2].map((y) => box(2.26, 0.025, 0.09, 0.005).translate(s * 2.1, y, 0))]) });
export const cloudSecurity = (): Raw => ({ light: [toZ(turn([[0, 0], [0.04, 0.3], [0.16, 0.6], [0.36, 0.88], [0.32, 0.9], [0.1, 0.62], [-0.04, 0.3], [-0.06, 0]]))], green: [toZ(turn([[0.3, 0.86], [0.3, 0.94], [0.4, 0.94], [0.4, 0.86], [0.3, 0.86]]))], steel: [...range(3).map((i) => bar([0.6 * Math.cos((i / 3) * TAU), 0.6 * Math.sin((i / 3) * TAU), 0.18], [0, 0, 0.75], 0.025)), rodZ(0.4, 0.1).translate(0, 0, -0.2)], copper: [ball(0.1, 0, 0, 0.76)] });

// ---------- Vault ----------
export const webSecurity = (): Raw => ({ steel: [ringZ(-0.3, 0.3, 2.3, 1.72, 0.08)], dark: [...aroundZ(16, 2.02, () => rodZ(0.7, 0.09, 6)), ringZ(-0.32, -0.25, 1.8, 0, 0.02)], green: [ringZ(-0.38, 0.12, 2.42, 2.2, 0.05)] });
export const cryptography = (): Raw => ({ green: [ringZ(-0.2, 0.2, 1.55, 0.2, 0.08)], steel: [...aroundZ(8, 1.52, () => rodY(0.5, 0.1)), ringZ(0.18, 0.28, 1.1, 0.95, 0.02)], light: [ringZ(0.18, 0.26, 0.92, 0.5, 0.02)], dark: aroundZ(24, 0.8, () => box(0.03, 0.14, 0.03, 0.006).translate(0, 0, 0.27)), glow: [ringZ(0.2, 0.24, 0.5, 0.44, 0.01)] });
export const securityTesting = (): Raw => ({ copper: [new THREE.TorusGeometry(0.62, 0.07, 10, 36)], steel: [rodZ(0.5, 0.18).translate(0, 0, -0.08), ...aroundZ(5, 0.42, () => rodY(0.85, 0.05))], dark: aroundZ(5, 0.88, () => ball(0.1)), light: [rodZ(0.06, 0.1).translate(0, 0, 0.2)] });
export const securityMonitoring = (): Raw => ({ light: [box(1.1, 0.5, 0.5, 0.1)], steel: [bar([-0.2, -0.2, 0], [-0.2, -0.75, -0.1], 0.07), ringZ(0.22, 0.42, 0.22, 0.12, 0.03).translate(0.25, 0, 0), box(0.5, 0.1, 0.4).translate(-0.2, -0.75, -0.1)], dark: [rodZ(0.2, 0.14).translate(0.25, 0, 0.26)], glow: [rodZ(0.04, 0.05).translate(-0.3, 0.08, 0.26)], green: [box(1.24, 0.08, 0.6, 0.03).translate(0, 0.29, 0.03)] });

// ---------- Crash test ----------
export const testingBasics = (): Raw => ({ dark: [box(6.2, 0.16, 2.2, 0.04).translate(0, -0.08, 0)], steel: [-0.6, 0.6].map((z) => box(5, 0.07, 0.1).translate(-0.4, 0.04, z)), light: [box(0.35, 1.5, 2, 0.05).translate(2.7, 0.75, 0)], copper: range(3).map((i) => box(0.04, 0.22, 2.02, 0.01).translate(2.51, 0.35 + i * 0.42, 0)), glow: [box(4.8, 0.03, 0.05, 0.01).translate(-0.4, 0.02, 0.98)] });
export const browserTesting = (): Raw => ({ dark: [ringY(-1, -0.8, 0.45, 0, 0.04), ball(0.2, 0, -0.45, 0), ball(0.17, -0.35, 0.5, 0), ball(0.14, 0.45, 0.85, 0)], green: [bar([0, -0.45, 0], [-0.35, 0.5, 0], 0.15), rodY(0.35, 0.22).translate(0, -0.65, 0)], light: [bar([-0.35, 0.5, 0], [0.45, 0.85, 0], 0.11)], steel: [bar([0.45, 0.85, 0], [0.7, 0.5, 0], 0.07), box(0.08, 0.3, 0.1).translate(0.62, 0.3, 0.12), box(0.08, 0.3, 0.1).translate(0.8, 0.3, -0.12)] });
export const loadTesting = (): Raw => ({ steel: [-0.75, 0.75].map((x) => rodY(2, 0.09).translate(x, 0, 0)), green: [box(1.3, 0.5, 0.9, 0.06).translate(0, 0.1, 0)], dark: [box(1.9, 0.18, 1).translate(0, 1.05, 0), box(1.9, 0.18, 1).translate(0, -1.05, 0)], copper: range(6).map((i) => new THREE.TorusGeometry(0.2, 0.045, 8, 20).rotateX(Math.PI / 2).translate(0, 0.42 + i * 0.1, 0)), light: [box(0.7, 0.2, 0.04, 0.01).translate(0, 0.1, 0.46)] });

// ---------- Camera ----------
export const userResearch = (): Raw => ({ dark: [ringZ(-0.55, 0.55, 1.05, 0.7, 0.05), ...aroundZ(28, 1.06, () => box(0.08, 0.05, 0.4, 0.01).translate(0, 0, 0.2))], green: [ringZ(-0.35, -0.2, 1.1, 0.8, 0.02)], steel: [ringZ(0.5, 0.6, 0.98, 0.8, 0.02)], glow: [new THREE.SphereGeometry(1.1, 28, 10, 0, TAU, 0, 0.72).rotateX(Math.PI / 2).translate(0, 0, -0.42)] });
export const uxFlows = (): Raw => ({ dark: [ringZ(-0.08, 0.08, 0.95, 0.8, 0.02)], steel: aroundZ(7, 0.5, () => slab(0.62, 0.62, 0.04, 0.08).rotateX(0.08).rotateZ(0.5)), copper: aroundZ(7, 0.86, () => rodZ(0.2, 0.04, 8)) });
export const wireframes = (): Raw => ({ steel: [slab(2, 1.5, 0.12, 0.06)], light: [box(1.7, 1.2, 0.05, 0.01).translate(0, 0, 0.07)], green: [slab(1.6, 0.26, 0.04, 0.03, 0.03).translate(0, 0.43, 0.11), slab(0.7, 0.7, 0.04, 0.03, 0.03).translate(-0.45, -0.13, 0.11), slab(0.75, 0.3, 0.04, 0.03, 0.03).translate(0.42, 0.07, 0.11), slab(0.75, 0.3, 0.04, 0.03, 0.03).translate(0.42, -0.33, 0.11)] });
export const visualDesign = (): Raw => ({ steel: [ringZ(-0.08, 0.08, 1, 0.86, 0.03)], green: [rodZ(0.05, 0.42, 32).translate(-0.24, -0.15, 0)], copper: [rodZ(0.05, 0.42, 32).translate(0.24, -0.15, 0.03)], light: [rodZ(0.05, 0.42, 32).translate(0, 0.26, 0.06)], dark: aroundZ(24, 1, () => box(0.06, 0.05, 0.14, 0.01)) });
export const figma = (): Raw => ({ steel: [ringY(-0.1, 0.14, 0.32, 0, 0.03).translate(-1.15, 0, 0), ...range(16).map((i) => box(0.03, 0.2, 0.04, 0.006).translate(-1.15 + 0.33 * Math.cos((i / 16) * TAU), 0.02, 0.33 * Math.sin((i / 16) * TAU)))], copper: [ringY(-0.1, 0.18, 0.17, 0, 0.04).translate(1.25, 0, 0.1)], green: [ringY(-0.1, 0.1, 0.22, 0, 0.03).translate(0.75, 0, -0.1)], light: [box(0.03, 0.03, 0.2, 0.005).translate(-1.15, 0.15, 0.12)] });
export const designSystems = (): Raw => ({ dark: [slab(3.7, 2.1, 0.9, 0.24), ...range(9).map((i) => box(0.6, 0.04, 0.04, 0.01).translate(1.4, -0.75 + i * 0.13, 0.46))], steel: [slab(3.6, 0.34, 0.86, 0.12).translate(0, 1.1, 0), ringZ(0.42, 0.52, 1.05, 0.9, 0.02).translate(-0.15, -0.05, 0)], green: [slab(0.66, 1.7, 0.96, 0.16).translate(-1.55, -0.1, 0)] });
export const usabilityTesting = (): Raw => ({ steel: [slab(1.2, 0.5, 0.75, 0.12)], dark: [slab(0.7, 0.3, 0.06, 0.06).translate(0, 0, 0.38), box(0.55, 0.3, 0.2).translate(0, 0, -0.42)], glow: [slab(0.45, 0.16, 0.05, 0.04).translate(0, 0, 0.41)] });

// ---------- Watch ----------
export const productResearch = (): Raw => ({ steel: [ringZ(-0.1, 0.1, 1.62, 1.42, 0.05)], copper: aroundZ(12, 1.52, () => box(0.05, 0.12, 0.04, 0.01).translate(0, 0, 0.1)), glow: [ringZ(-0.02, 0.04, 1.43, 1.38, 0.01)] });
export const productStrategy = (): Raw => ({ green: [ringZ(-0.3, 0.3, 1.72, 1.4, 0.1), rodZ(0.1, 1.5, 48).translate(0, 0, -0.26)], steel: [ring(-0.02, 0.28, 0.2, 0, 0.03).translate(1.74, 0, 0), ...around(12, 0.2, () => box(0.24, 0.04, 0.05, 0.01), 1.88)] });
export const prioritising = (): Raw => ({ dark: [box(0.13, 0.95, 0.05, 0.02).translate(0, 0.38, 0).rotateZ(1), box(0.1, 1.25, 0.05, 0.02).translate(0, 0.52, 0.05).rotateZ(-0.6)], copper: [box(0.04, 1.6, 0.04, 0.01).translate(0, 0.45, 0.1).rotateZ(-2.4), rodZ(0.24, 0.11).translate(0, 0, 0.04)] });
export const agile = (): Raw => ({ steel: move(gearZ(0.62, 0.14, 18), -0.4, 0.3), copper: [...move(gearZ(0.42, 0.14, 13), 0.62, 0.42, 0.02), ...move(gearZ(0.24, 0.14, 8), 0.05, -0.92)], green: move(gearZ(0.5, 0.14, 15), 0.52, -0.5), dark: [slab(2, 0.2, 0.08, 0.08).rotateZ(0.5).translate(0.05, 0.05, -0.12), rodZ(0.3, 0.1).translate(-0.4, 0.3, 0), rodZ(0.3, 0.08).translate(0.52, -0.5, 0)] });
export const productMetrics = (): Raw => ({ light: [rodZ(0.08, 1.38, 56)], dark: aroundZ(12, 1.16, () => box(0.07, 0.24, 0.04, 0.01).translate(0, 0, 0.05)), green: [ringZ(0.03, 0.07, 0.36, 0.3, 0.01).translate(0, -0.6, 0), ...range(3).map((i) => box(0.09, 0.1 + i * 0.09, 0.04, 0.01).translate(-0.13 + i * 0.13, -0.72 + (0.1 + i * 0.09) / 2, 0.05))] });
export const stakeholders = (): Raw => ({ dark: [-1, 1].flatMap((s) => range(5).map((i) => slab(1.5 - i * 0.08, 0.42, 0.18, 0.08).rotateX(-s * (i * 0.2 + 0.1)).translate(0, s * (1.93 + i * 0.385), -0.12 - i * i * 0.045 - i * 0.03))), steel: [-1, 1].flatMap((s) => [rod(1.7, 0.08).translate(0, s * 1.74, -0.1), rod(1.5, 0.05).translate(0, s * 2.35, -0.05)]) });

// ---------- Bodies that belong to an object but are not a skill ----------
export const desk = (): Raw => ({ dark: [box(5.4, 0.2, 1.9, 0.06)], steel: [box(5.2, 0.4, 1.5, 0.06).translate(0, -0.28, -0.05), ...[-2.2, 2.2].map((x) => box(0.3, 1, 1.2, 0.05).translate(x, -0.9, -0.05))] });
export const microscope = (): Raw => ({ dark: [box(2.6, 0.24, 2, 0.1).translate(0, -2, 0)], steel: [pipe([[0, -1.9, -0.75], [0, -0.6, -1.1], [0, 0.9, -0.95], [0, 1.5, -0.3]], 0.2, 40), rodY(1.3, 0.26).rotateX(-0.35).translate(0, 1.85, -0.35)], light: [rodY(0.22, 0.33).rotateX(-0.35).translate(0, 2.5, -0.58)] });
export const launchPad = (): Raw => ({ dark: [box(5.6, 0.2, 2.8, 0.05).translate(0, -2.75, 0)], steel: [[-1.95, 0.25], [-1.45, 0.25], [-1.95, -0.25], [-1.45, -0.25]].map(([x, z]): Geo => rodY(5, 0.05, 8).translate(x, -0.2, z)).concat(range(9).flatMap((i) => [bar([-1.95, -2.6 + i * 0.55, 0.25], [-1.45, -2.05 + i * 0.55, 0.25], 0.03), box(0.6, 0.05, 0.6, 0.01).translate(-1.7, -2.6 + i * 0.6, 0)])), copper: [box(0.9, 0.08, 0.2).translate(-1.05, 0.6, 0)] });
export const car = (): Raw => ({ light: [box(2.5, 0.5, 1.2, 0.16).translate(0, 0.5, 0), box(1.3, 0.48, 1.05, 0.18).translate(-0.15, 0.93, 0)], dark: [box(1.12, 0.3, 1.08, 0.05).translate(-0.15, 0.95, 0), ...[-0.8, 0.8].flatMap((x) => [-0.55, 0.55].map((z) => rodZ(0.22, 0.32, 24).translate(x, 0.32, z)))], steel: [-0.8, 0.8].flatMap((x) => [-0.67, 0.67].map((z) => rodZ(0.04, 0.17).translate(x, 0.32, z))), green: [box(2.54, 0.12, 1.22, 0.03).translate(0, 0.5, 0)] });
export const plant = (): Raw => ({ dark: [box(7, 0.18, 2.8, 0.05).translate(0, -1.72, 0)] });
/** A shelf of the server rack with a skill standing on it. */
export const shelf = (part: () => Raw, scale: number, height: number, turn = 0) => (): Raw => {
  const raw: Raw = {};
  for (const [f, list] of Object.entries(part()) as [Finish, Geo[]][]) raw[f] = list.map((g) => g.rotateZ(turn).scale(scale, scale, scale));
  const y = -height / 2;
  raw.steel = [...(raw.steel ?? []), box(3.6, 0.09, 1.8, 0.03).translate(0, y, 0), ...[[-1.86, 0.9], [1.86, 0.9], [-1.86, -0.9], [1.86, -0.9]].map(([a, b]) => box(0.13, height + 0.05, 0.13, 0.01).translate(a, 0, b))];
  raw.dark = [...(raw.dark ?? []), ...[-1.05, 1.05].map((x) => box(0.9, height * 0.72, 1.3, 0.04).translate(x * 1.18, 0, -0.05))];
  raw.light = [...(raw.light ?? []), ...[-1.24, 1.24].flatMap((x) => [0, 1, 2].map((i) => box(0.6, 0.035, 0.03, 0.008).translate(x, -height * 0.18 + i * height * 0.15, 0.61)))];
  raw.glow = [...(raw.glow ?? []), ...[-1.55, 0.93].map((x) => box(0.09, 0.05, 0.03, 0.01).translate(x, -height * 0.29, 0.61))];
  return raw;
};

// ---------- Company, AI and data roles ----------
export const industry = (): Raw => ({ dark: [box(1, 1.9, 0.8, 0.04)], light: [box(0.66, 1.2, 0.76, 0.03).translate(0.78, -0.35, 0)], green: [box(2.1, 0.12, 1.1, 0.03).translate(0.3, -1, 0), box(1.1, 0.1, 0.9, 0.03).translate(0, 0.98, 0), box(0.76, 0.08, 0.86, 0.02).translate(0.78, 0.28, 0)], glow: range(4).flatMap((r) => range(3).map((c) => box(0.18, 0.2, 0.03, 0.005).translate(-0.28 + c * 0.28, 0.65 - r * 0.36, 0.41))), steel: [...range(3).map((r) => box(0.44, 0.14, 0.03, 0.005).translate(0.78, 0.02 - r * 0.3, 0.39)), rodY(0.4, 0.025).translate(0.2, 1.2, 0)], copper: [box(0.26, 0.36, 0.04, 0.01).translate(0, -0.77, 0.41)] });
export const crm = (): Raw => ({ green: [slab(2, 1.4, 0.1, 0.14).translate(0.12, 0.14, -0.14), ball(0.2, -0.55, 0.2, 0.06), rodZ(0.1, 0.32, 24).scale(1, 0.62, 1).translate(-0.55, -0.22, 0.08)], light: [slab(2, 1.4, 0.1, 0.14)], dark: [box(0.8, 0.12, 0.04, 0.01).translate(0.42, 0.3, 0.06)], steel: [box(0.8, 0.08, 0.04, 0.01).translate(0.42, 0.04, 0.06), box(0.55, 0.08, 0.04, 0.01).translate(0.3, -0.16, 0.06)], copper: [box(0.36, 0.16, 0.05, 0.01).translate(0.62, -0.44, 0.06)] });
export const databricks = (): Raw => {
  const tile = (y: number) => box(1.25, 0.24, 1.25, 0.03).rotateY(Math.PI / 4).translate(0, y, 0);
  return { copper: [tile(-0.72)], steel: [tile(-0.24), rodY(1.7, 0.09)], light: [tile(0.24)], green: [tile(0.72)] };
};
export const cloudArchitecture = (): Raw => ({ light: [ball(0.52, 0, 0.62), ball(0.4, -0.58, 0.45), ball(0.42, 0.58, 0.47), ball(0.36, 0.28, 0.9, -0.05), box(1.7, 0.42, 0.62, 0.18).translate(0, 0.27, 0)], steel: [-0.75, 0, 0.75].map((x) => rodY(0.6, 0.04).translate(x, -0.2, 0)), green: [-0.75, 0.75].map((x) => box(0.5, 0.42, 0.5, 0.04).translate(x, -0.68, 0)), dark: [box(0.5, 0.42, 0.5, 0.04).translate(0, -0.68, 0)], glow: [-0.75, 0, 0.75].map((x) => box(0.26, 0.05, 0.02, 0.005).translate(x, -0.62, 0.26)) });
export const gpu = (): Raw => {
  const fans = [-1.35, 1.35];
  return {
    dark: [slab(5.4, 2.3, 0.3, 0.2), ...fans.map((x) => rodZ(0.1, 0.92, 40).translate(x, 0, 0.17))],
    green: [slab(5.6, 2.5, 0.12, 0.12).translate(0, 0, -0.3), ...fans.map((x) => ringZ(0.1, 0.34, 1.06, 0.92, 0.03).translate(x, 0, 0)), ...fans.map((x) => rodZ(0.2, 0.26, 24).translate(x, 0, 0.27))],
    steel: [...fans.flatMap((x) => aroundZ(9, 0.57, () => box(0.2, 0.6, 0.04, 0.01).rotateY(0.6)).map((g) => g.translate(x, 0, 0.26))), box(0.1, 2.9, 0.75, 0.02).translate(-2.85, -0.1, 0)],
    light: [box(0.1, 1.5, 0.05, 0.01).translate(0, 0, 0.17)],
    copper: range(14).map((i) => box(0.11, 0.24, 0.05, 0.005).translate(-1.6 + i * 0.16, -1.34, -0.3)),
  };
};
export const modelServing = (): Raw => ({ dark: [box(1.5, 0.9, 1, 0.08)], green: [box(1.7, 0.14, 1.2, 0.04).translate(0, 0.52, 0), box(1.7, 0.14, 1.2, 0.04).translate(0, -0.52, 0)], steel: [-0.45, 0, 0.45].map((x) => rodZ(0.4, 0.13).translate(x, -0.18, 0.62)), copper: [-0.45, 0, 0.45].map((x) => new THREE.ConeGeometry(0.2, 0.3, 20).rotateX(Math.PI / 2).translate(x, -0.18, 0.95)), glow: [box(1.1, 0.1, 0.03, 0.01).translate(0, 0.22, 0.51)] });
export const fineTuning = (): Raw => {
  const s: [number, number][] = [[-0.5, 0.25], [0, -0.2], [0.5, 0.4]];
  return { dark: [slab(1.7, 1.7, 0.16, 0.16)], steel: s.map(([x]) => box(0.07, 1.2, 0.05, 0.01).translate(x, 0, 0.1)), green: s.map(([x, y]) => box(0.34, 0.2, 0.2, 0.05).translate(x, y, 0.18)), glow: s.map(([x, y]) => box(0.24, 0.03, 0.02, 0.005).translate(x, y, 0.29)), copper: [[-0.7, 0.7], [0.7, 0.7], [-0.7, -0.7], [0.7, -0.7]].map(([x, y]) => rodZ(0.04, 0.05).translate(x, y, 0.09)) };
};

export const robot = (): Raw => ({
  light: [box(2, 1.35, 1.4, 0.3).translate(0, 2.4, 0), ...[-1, 1].map((s) => box(0.5, 1.5, 0.55, 0.14).translate(s * 0.62, -2.35, 0))],
  dark: [box(1.6, 0.8, 0.2, 0.14).translate(0, 2.4, 0.65), ...[-1, 1].map((s) => box(0.72, 0.36, 1.1, 0.12).translate(s * 0.62, -3.2, 0.14))],
  glow: [-0.38, 0.38].map((x) => rodZ(0.06, 0.17, 24).translate(x, 2.42, 0.75)),
  steel: [rodY(0.5, 0.3).translate(0, 1.6, 0), ...[-1, 1].map((s) => pipe([[s * 1.6, 0.7, 0], [s * 2.15, -0.1, 0.1], [s * 2.05, -0.9, 0.65]], 0.17, 24))],
  green: [...[-1, 1].map((s) => rod(0.24, 0.36, 24).translate(s * 1.08, 2.4, 0)), ...[-1, 1].map((s) => ball(0.27, s * 2.05, -0.95, 0.7))],
});
export const stand = (): Raw => ({ dark: [box(7, 0.2, 3, 0.05).translate(0, -1.62, 0)], steel: [-2, 2].map((x) => box(0.24, 0.3, 0.9, 0.03).translate(x, -1.4, -0.45)) });
export const rover = (): Raw => {
  const w = [-1.75, 0, 1.75].flatMap((x) => [-1.2, 1.2].map((z): [number, number] => [x, z]));
  return {
    light: [box(4, 0.5, 1.9, 0.12)], green: [box(4.06, 0.14, 1.96, 0.04).translate(0, 0.02, 0), box(0.9, 0.42, 0.5, 0.08).translate(1.45, 2.35, 0)],
    dark: [...w.map(([x, z]) => rodZ(0.42, 0.52, 28).translate(x, -0.62, z)), ...[-0.2, 0.2].map((y) => rod(0.08, 0.13, 20).translate(1.93, 2.35, y))],
    steel: [...w.map(([x, z]) => rodZ(0.46, 0.22, 20).translate(x, -0.62, z)), ...w.map(([x, z]) => bar([x * 0.75, -0.1, z * 0.75], [x, -0.62, z * 0.82], 0.07)), rodY(2, 0.09).translate(1.45, 1.2, 0)],
  };
};
export const conveyor = (): Raw => ({
  dark: [box(7, 0.16, 1.7, 0.07), box(7, 0.16, 1.7, 0.07).translate(0, -0.42, 0)],
  green: [-0.93, 0.93].map((z) => box(7.1, 0.3, 0.12, 0.03).translate(0, -0.21, z)),
  steel: [...range(13).map((i) => rodZ(1.7, 0.13).translate(-3.3 + i * 0.55, -0.21, 0)), ...[-2.9, 2.9].flatMap((x) => [-0.75, 0.75].map((z) => box(0.18, 1.2, 0.18, 0.02).translate(x, -1.05, z))), ...[-1, 1].map((s) => box(0.16, 2.9, 0.16, 0.02).translate(0, 1.2, s * 1.1)), box(0.3, 0.2, 2.5, 0.03).translate(0, 2.65, 0)],
});
export const telescope = (): Raw => {
  const tilt = (g: Geo) => g.rotateZ(0.35).translate(0, 1.2, 0);
  return {
    light: [tilt(ring(-1.35, 1.35, 0.62, 0.5))], green: [tilt(ring(-0.25, 0.25, 0.72, 0.6)), tilt(ring(1.1, 1.35, 0.78, 0.6))], copper: [ball(0.3, 0, 0.42, 0)],
    dark: [tilt(rod(0.5, 0.2, 24).translate(-2.75, 0, 0)), ...range(3).map((i) => ball(0.13, 1.5 * Math.cos((i / 3) * TAU + 0.5), -2.3, 1.5 * Math.sin((i / 3) * TAU + 0.5)))],
    steel: range(3).map((i) => bar([0, 0.4, 0], [1.5 * Math.cos((i / 3) * TAU + 0.5), -2.3, 1.5 * Math.sin((i / 3) * TAU + 0.5)], 0.08)),
  };
};
export const briefcase = (): Raw => {
  const lid = (g: Geo) => g.translate(0, 1.35, 0).rotateX(-0.28).translate(0, 0, -1.15);
  return {
    green: [box(4.6, 0.12, 2.3, 0.05).translate(0, -0.42, 0), ...[-1.12, 1.12].map((z) => box(4.6, 0.8, 0.12, 0.04).translate(0, -0.05, z)), ...[-2.26, 2.26].map((x) => box(0.12, 0.8, 2.3, 0.04).translate(x, -0.05, 0)), lid(slab(4.6, 2.5, 0.14, 0.2)), lid(slab(4.6, 2.5, 0.4, 0.2, 0.12).translate(0, 0, 0.2))],
    dark: [box(4.3, 0.06, 2.1, 0.02).translate(0, -0.33, 0), lid(slab(4.2, 2.1, 0.06, 0.12).translate(0, 0, 0.09)), pipe([[-0.6, -0.05, 1.15], [-0.55, -0.05, 1.5], [0.55, -0.05, 1.5], [0.6, -0.05, 1.15]], 0.09, 32)],
    copper: [-1.5, 1.5].map((x) => box(0.36, 0.3, 0.08, 0.02).translate(x, 0.12, 1.2)),
  };
};
/** Priorities outside the watch, where loose clock hands would make no sense. */
export const checklist = (): Raw => ({ steel: [slab(1.3, 1.7, 0.1, 0.1), box(0.5, 0.18, 0.16, 0.04).translate(0, 0.82, 0.06)], light: [slab(1.12, 1.46, 0.05, 0.05).translate(0, -0.03, 0.06)], green: [0.42, 0, -0.42].map((y) => box(0.2, 0.2, 0.06, 0.02).translate(-0.34, y, 0.1)), dark: [0.42, 0, -0.42].map((y, i) => box(0.56 - i * 0.12, 0.08, 0.03, 0.01).translate(0.14 - i * 0.06, y, 0.1)) });

// ---------- The train on the Job-Ready Pack page. It drives towards +x, rails are at y = 0 ----------
type Load = [Raw, P3, number?];
/** Puts several shapes together as one. */
export function combine(...loads: Load[]): Raw {
  const all: Raw = {};
  for (const [raw, at, scale = 1] of loads) for (const [f, list] of Object.entries(raw) as [Finish, Geo[]][]) all[f] = [...(all[f] ?? []), ...list.map((g) => g.scale(scale, scale, scale).translate(...at))];
  return all;
}
export const person = (): Raw => ({ copper: [ball(0.17, 0, 0.92)], light: [new THREE.CylinderGeometry(0.13, 0.24, 0.62, 20).translate(0, 0.42, 0)], dark: [box(0.2, 0.36, 0.14, 0.04).translate(-0.2, 0.48, 0)] });
export const axle = (r: number): Raw => ({ dark: [-0.62, 0.62].flatMap((z) => [ringZ(-0.07, 0.07, r, r * 0.72, 0.02).translate(0, 0, z), rodZ(0.16, r * 0.24).translate(0, 0, z)]), steel: [rodZ(1.3, 0.06), ...[-0.62, 0.62].flatMap((z) => range(3).map((i) => box(r * 1.5, 0.07, 0.06, 0.01).rotateZ((i * Math.PI) / 3).translate(0, 0, z)))] });
export const engine = (): Raw => ({
  dark: [box(3.8, 0.26, 1.2, 0.05).translate(0, 0.62, 0), box(1.45, 0.14, 1.65, 0.05).translate(-1.15, 2.62, 0), rodY(0.6, 0.17, 24).translate(1.15, 2.15, 0), ringY(2.38, 2.52, 0.26, 0.12, 0.03).translate(1.15, 0, 0), ring(1.62, 1.72, 0.5, 0)],
  green: [rod(2.3, 0.6, 40).translate(0.5, 1.4, 0), box(1.15, 1.85, 1.4, 0.08).translate(-1.15, 1.65, 0)],
  steel: [-0.35, 0.4, 1.1].map((x) => ring(x, x + 0.1, 0.64, 0.5, 0.02)).map((g) => g.translate(0, 1.4, 0)).concat(ring(1.58, 1.7, 0.66, 0.46, 0.03).translate(0, 1.4, 0), box(2.3, 0.08, 0.06, 0.01).translate(0.2, 0.42, 0.76)),
  light: [box(3.84, 0.1, 1.3, 0.03).translate(0, 0.78, 0)],
  copper: [ball(0.27, 0.35, 1.98), box(0.7, 0.36, 1.25, 0.05).rotateZ(-0.7).translate(1.98, 0.42, 0)],
  glow: [rod(0.14, 0.17, 24).translate(1.76, 1.95, 0), ...[-0.71, 0.71].map((z) => box(0.6, 0.55, 0.03, 0.01).translate(-1.15, 2.05, z))],
});
export const cart = (): Raw => ({ dark: [box(1.8, 0.2, 1.3, 0.04).translate(0, 0.62, 0)], green: [-0.62, 0.62].map((z) => box(1.8, 0.5, 0.1, 0.03).translate(0, 0.95, z)).concat([-0.86, 0.86].map((x) => box(0.1, 0.5, 1.3, 0.03).translate(x, 0.95, 0))), steel: [box(0.5, 0.08, 0.12, 0.02).translate(1.1, 0.6, 0)] });
const bed = (): Raw => ({ dark: [box(3.2, 0.22, 1.35, 0.05).translate(0, 0.66, 0)], green: [box(3.24, 0.12, 1.42, 0.03).translate(0, 0.82, 0)], steel: [box(0.6, 0.08, 0.12, 0.02).translate(1.8, 0.62, 0), ...[-1.3, 1.3].map((x) => box(0.2, 0.3, 0.5, 0.03).translate(x, 1, 0))] });
export const portfolioCoach = (): Raw => combine([bed(), [0, 0, 0]], [html(), [0, 2.05, 0], 0.78], [css(), [0, 1.98, 0.06], 0.74]);
const paper = (): Raw => ({ light: [slab(1.5, 2.05, 0.06, 0.05)], dark: [box(0.75, 0.13, 0.03, 0.01).translate(-0.25, 0.75, 0.04)], green: [0.42, -0.12, -0.6].map((y) => box(0.42, 0.08, 0.03, 0.01).translate(-0.42, y, 0.04)), steel: [0.26, 0.13, -0.28, -0.41, -0.76].map((y, i) => box(1.15 - (i % 2) * 0.3, 0.05, 0.03, 0.008).translate(-0.05 - (i % 2) * 0.15, y, 0.04)) });
export const resumeCoach = (): Raw => combine([bed(), [0, 0, 0]], [paper(), [0.62, 1.95, 0.25]], [paper(), [-0.35, 1.95, -0.05]], [{ copper: [box(3, 0.12, 0.12, 0.03).translate(0, 0, 0.62)] }, [0, 0.98, 0]]);
export const linkedinCoach = (): Raw => combine([bed(), [0, 0, 0]], [crm(), [-0.42, 1.88, 0], 1.12], [person(), [1.1, 0.88, 0.2], 1.05], [person(), [1.35, 0.88, -0.35], 0.95]);

export const STOP = 26;
/** Rails, stations and trees for all five stops. */
export function railway(): Raw {
  const from = -20, to = STOP * 4 + 22, length = to - from, mid = (from + to) / 2;
  const track = (z: number, a: number, b: number): Raw => ({ steel: [-0.62, 0.62].map((r) => box(b - a, 0.1, 0.08, 0.01).translate((a + b) / 2, -0.05, z + r)), dark: range(Math.floor((b - a) / 0.9)).map((i) => box(0.26, 0.08, 1.8, 0.01).translate(a + 0.5 + i * 0.9, -0.14, z)) });
  const tree = (h: number): Raw => ({ copper: [rodY(0.5, 0.09, 8).translate(0, 0.25, 0)], green: [new THREE.ConeGeometry(0.7, h, 12).translate(0, 0.4 + h / 2, 0), new THREE.ConeGeometry(0.5, h * 0.7, 12).translate(0, 0.7 + h * 0.75, 0)] });
  const station = (x: number, wide: number): Load[] => [[{ light: [box(wide, 0.5, 2.4, 0.06)], green: [box(wide + 0.04, 0.12, 2.46, 0.04).translate(0, 0.2, 0)], steel: [-1.7, 1.7].map((p) => box(0.12, 3.3, 0.12, 0.02).translate(p, 1.8, -0.3)) }, [x, 0, -4.6]]];
  const college: Raw = { light: [box(6, 2.6, 2, 0.05).translate(0, 1.3, 0)], dark: [new THREE.CylinderGeometry(0.1, 3.6, 1.2, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.45).translate(0, 3.2, 0), box(0.8, 1.5, 0.08, 0.02).translate(0, 0.75, 1.02)], green: range(6).map((i) => rodY(2.5, 0.14, 16).translate(-2.5 + i, 1.25, 1.2)), glow: [-2, -1.2, 1.2, 2].map((p) => box(0.4, 0.7, 0.05, 0.01).translate(p, 1.4, 1.02)) };
  const parts: Load[] = [[track(0, from, to), [0, 0, 0]], [college, [-9.5, -0.2, -8]]];
  range(5).forEach((i) => parts.push(...station(i * STOP - 2, i === 4 ? 15 : 9)));
  [1, 2, 3].forEach((i) => parts.push([track(-2, i * STOP - 16, i * STOP + 1), [0, 0, 0]]));
  ([[-10, 2.3], [-5.6, 1.7], [0.8, 1.9], [4.6, 2.6], [8.6, 2]] as const).forEach(([x, s]) => parts.push([industry(), [STOP * 4 + x, s - 0.2, -9.5], s]));
  range(46).forEach((i) => {
    const x = from + 2 + ((i * 37) % 46) * ((length - 4) / 46), near = Math.abs(((x + 2 + STOP / 2) % STOP) - STOP / 2);
    if (x > STOP * 4 - 14 || (x < 0 && x > -12)) return;
    parts.push([tree(1.5 + ((i * 7) % 5) * 0.28), [x, -0.2, near < 6 ? -8.5 - (i % 3) : -5 - (i % 5) * 1.3], 1 + (i % 3) * 0.2]);
  });
  parts.push([{ light: [box(length, 0.02, 0.01).translate(mid, -0.4, 0)] }, [0, 0, 0]]);
  return combine(...parts);
}
