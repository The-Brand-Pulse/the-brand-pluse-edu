import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import * as S from './shapes';
import type { Finish, Geo, Raw } from './shapes';

type P3 = [number, number, number];
type Spin = ['x' | 'z', number];
type Placed = { skill: string; shape: () => Raw; at: P3; out: P3; scale?: number; rot?: P3; spin?: Spin };
type Model = {
  /** One entry per skill of the role. */
  parts: Placed[];
  body?: () => Raw;
  yaw: number;
  /** Extra tilt of the object on wide screens and on phones. */
  wide?: P3;
  tall?: P3;
  /** 'full' uses the whole width below the heading, with names on top. Others stand beside it, with names at the right. */
  place?: 'full';
};
export type BuiltPart = { skill: string; at: THREE.Vector3; out: THREE.Vector3; spin?: Spin; mark: THREE.Vector3 | null; meshes: [Finish, Geo][]; box: THREE.Box3 };
export type BuiltModel = Omit<Model, 'parts' | 'body'> & { parts: BuiltPart[]; body: [Finish, Geo][]; bodyBox: THREE.Box3 | null };

const Q = Math.PI / 2;
const DEPTH_TALL: P3 = [-0.95, 0, 0];

/** Flat layers, one behind the other. `z` is the order from back to front. */
const layer = (skill: string, shape: () => Raw, z: number, gap: number, spread: number, x = 0, y = 0, more: Partial<Placed> = {}): Placed => ({ skill, shape, at: [x, y, z * gap], out: [x, y, z * spread], ...more });

/** Parts in a row on one shaft. */
function row(list: [string, () => Raw, number, Spin?][], gap: number): Placed[] {
  const total = list.reduce((n, p) => n + p[2], 0);
  let x = -total / 2;
  return list.map(([skill, shape, length, spin], i) => {
    const at = x + length / 2;
    x += length;
    return { skill, shape, at: [at, 0, 0], out: [at + (i - (list.length - 1) / 2) * gap, 0, 0], spin };
  });
}

/** Where the line from a name touches its part, for parts that others partly cover. Default: right of the middle. */
const marks: Record<string, P3> = {
  html: [1.3, 1.33, 0.12], javascript: [-0.58, 0.5, 0.11], agile: [-0.95, 0.45, 0.07], css: [1.2, 0.98, 0.05], typescript: [1.7, -1.05, 0.12], 'react-native': [1, 1.3, 0.1], 'app-release': [0.8, 1.7, 0],
  unity: [1, 0.68, 0.33], 'game-maths': [0.62, -0.4, 0.3], 'game-design': [1.4, 0, 0.2], electronics: [0.6, -1.35, 0.08], pipelines: [0.9, -0.3, 0.2], 'cloud-cost': [1.7, 0.3, 0.05],
  'web-security': [-0.7, 1.9, 0.3], cryptography: [0.9, 1, 0.2], 'testing-basics': [-0.8, 0, 0.95], figma: [1.25, 0.1, 0.1], 'user-research': [0.4, 0.98, 0], 'design-systems': [1.6, 0.9, 0.45],
  'product-research': [1.45, 0.4, 0.1], 'product-strategy': [-1.2, 0.9, 0.3], 'product-metrics': [-0.5, 1.1, 0.05], stakeholders: [0.4, 2.7, -0.3],
};

export const models: Record<string, Model> = {
  frontend: {
    yaw: 0.62, wide: [0.12, 0, 0], tall: DEPTH_TALL,
    parts: [
      layer('html', S.html, -1, 0.2, 1.05), layer('css', S.css, 0, 0.2, 1.05, 0, -0.12), layer('javascript', S.javascript, 1, 0.24, 1.05, -0.2, -0.1),
      layer('git', S.git, -2, 0.18, 1.05), layer('typescript', S.typescript, 2, 0.22, 1.05), layer('react', S.react, 3, 0.22, 1.05, 0, -0.1), layer('web-quality', S.webQuality, 4, 0.24, 1.05, 0.5, 0.2, { scale: 0.85 }),
    ],
  },
  backend: {
    yaw: 0.5, wide: [0.1, 0, 0],
    parts: ([['python', S.python, 0.4], ['sql', S.sql, 0.38], ['apis', S.apis, 0.38], ['git', S.git, 0.48], ['auth', S.auth, 0.5], ['caching', S.caching, 0.42], ['docker', S.docker, 0.5]] as [string, () => Raw, number][])
      .map(([skill, shape, scale], i) => ({ skill, shape: S.shelf(shape, scale, 0.86, skill === 'git' ? Q : 0), at: [0, (i - 3) * 0.91, 0], out: [0, (i - 3) * 1.35, 0] })),
  },
  'full-stack': {
    yaw: 0.4, wide: [0.12, 0, 0],
    parts: [
      { skill: 'html', shape: S.html, at: [-1.05, 0.2, 0.1], out: [-1.7, 0.2, -0.2] }, { skill: 'css', shape: S.css, at: [-1.05, 0.08, 0.25], out: [-1.7, 0.08, 0.9] }, { skill: 'javascript', shape: S.javascript, at: [-1.2, 0.05, 0.5], out: [-1.8, 0.05, 2], scale: 0.9 }, { skill: 'react', shape: S.react, at: [-1.05, 0.05, 0.75], out: [-1.7, 0.05, 3.1], scale: 0.9 },
      { skill: 'nodejs', shape: S.nodejs, at: [2.05, -0.7, 0.2], out: [2.6, -0.75, 0.2], scale: 0.7 }, { skill: 'sql', shape: S.sql, at: [2.05, 0.38, 0.2], out: [2.6, 0.75, 0.2], scale: 0.55 }, { skill: 'auth', shape: S.auth, at: [2.05, 1.35, 0.2], out: [2.6, 2.3, 0.2], scale: 0.7 },
      { skill: 'deployment', shape: S.deployment, at: [0, -1.42, 0.2], out: [0, -2.3, 0.6] },
    ],
  },
  mobile: {
    yaw: 0.72, wide: [0.1, 0, 0], tall: [-1, 0, 0],
    parts: [
      layer('javascript', S.javascript, 0, 0.12, 1.05, 0.3, 1, { scale: 0.6 }), layer('react', S.react, 1, 0.12, 1.05, 0, -0.7, { scale: 0.48 }), layer('mobile-ui', S.mobileUi, 3, 0.1, 1.05), layer('react-native', S.reactNative, 2, 0.08, 1.05),
      layer('device-features', S.deviceFeatures, -3, 0.12, 1.05, 0.35, 1.25, { rot: [0, Math.PI, 0], scale: 0.9 }), layer('app-data', S.appData, -1, 0.1, 1.05, 0, -0.5), layer('app-release', S.appRelease, -2, 0.11, 1.05),
    ],
  },
  game: {
    yaw: 0.45, wide: [-0.2, 0, 0], tall: [-0.8, 0, 0],
    parts: [
      { skill: 'csharp', shape: S.csharp, at: [0, 0, -0.1], out: [0, -1.9, 0.2] }, layer('unity', S.unity, 0, 0.1, 1.1), { skill: 'game-maths', shape: S.gameMaths, at: [0, 0, 0.4], out: [-0.3, 0, 1.5] }, { skill: 'git', shape: S.git, at: [0, 0.1, -0.35], out: [0, 2.75, -0.5], scale: 0.7 },
      { skill: 'game-graphics', shape: S.gameGraphics, at: [1.4, 0.3, 0.36], out: [1.7, 0.4, 1.7] }, { skill: 'game-audio', shape: S.gameAudio, at: [0, -0.35, 0.34], out: [0.4, -0.9, 2.1], scale: 0.62 }, { skill: 'game-design', shape: S.gameDesign, at: [0, 0.92, -0.05], out: [0, 1.7, -0.3] },
    ],
  },
  embedded: {
    yaw: 0.35, wide: [-0.75, 0, 0], tall: [-0.75, 0, 0],
    parts: [
      { skill: 'c', shape: S.c, at: [1.5, 0.75, 0.2], out: [1.6, 0.75, 1.6] }, { skill: 'electronics', shape: S.electronics, at: [0, 0, 0], out: [0, 0, -0.5] }, { skill: 'microcontrollers', shape: S.microcontrollers, at: [-0.15, 0.35, 0.22], out: [-0.15, 0.35, 2] },
      { skill: 'sensors', shape: S.sensors, at: [-1.75, -0.35, 0.22], out: [-1.9, -0.35, 1.4] }, { skill: 'protocols', shape: S.protocols, at: [0.9, -1.2, 0.24], out: [1, -1.3, 1.2] }, { skill: 'rtos', shape: S.rtos, at: [1.75, -0.3, 0.2], out: [2.1, -0.3, 1.9] },
    ],
  },
  'data-analyst': {
    yaw: 0.32, wide: [0.12, 0, 0], body: S.desk,
    parts: [
      { skill: 'excel', shape: S.excel, at: [-2.2, 0.82, 0.45], out: [-3.1, 1.2, 0.7], rot: [0, 0.45, 0], scale: 0.95 }, { skill: 'sql', shape: S.sql, at: [-1.2, 0.42, 0.72], out: [-2.1, 0.5, 2], scale: 0.32 }, { skill: 'statistics', shape: S.statistics, at: [1.95, 0.77, 0.15], out: [3.1, 1.1, 0.6], rot: [0, -0.45, 0], scale: 0.9 },
      { skill: 'power-bi', shape: S.powerBi, at: [0, 1.35, -0.2], out: [0, 1.6, -0.6] }, { skill: 'python', shape: S.python, at: [1.35, 0.42, 0.7], out: [1.9, 0.5, 2], scale: 0.32 }, { skill: 'pandas', shape: S.pandas, at: [0, 0.2, 0.5], out: [0, 0.4, 1.7], rot: [-1.1, 0, 0], scale: 0.7 }, { skill: 'data-story', shape: S.dataStory, at: [0, 3.15, -0.3], out: [0, 3.9, -0.3], scale: 0.85 },
    ],
  },
  'data-scientist': {
    yaw: 0.55, wide: [0.1, 0, 0], body: S.microscope,
    parts: [
      { skill: 'python', shape: S.python, at: [0, -1.05, -1], out: [-1.9, -1.2, -1.2], scale: 0.42 }, { skill: 'statistics', shape: S.statistics, at: [0, -1.45, 0.5], out: [0, -1.4, 1.9], scale: 0.6 }, { skill: 'pandas', shape: S.pandas, at: [0, -0.38, 0.35], out: [0, -0.5, 2.6], rot: [-Q, 0, 0], scale: 0.6 }, { skill: 'sql', shape: S.sql, at: [0, 0.35, -1.1], out: [-1.8, 0.5, -1.4], scale: 0.36 },
      { skill: 'machine-learning', shape: S.machineLearning, at: [0, 1.5, 0.35], out: [-0.2, 1.7, 1.9], scale: 0.6 }, { skill: 'experiments', shape: S.experiments, at: [0, 0.42, 0.35], out: [0, 0.5, 0.9] }, { skill: 'data-story', shape: S.dataStory, at: [0, 3.2, -0.3], out: [0, 3.7, -0.3], scale: 0.75 },
    ],
  },
  'data-engineer': {
    yaw: 0.35, wide: [0.14, 0, 0], body: S.plant,
    parts: [
      { skill: 'python', shape: S.python, at: [-2.6, -1.05, 0.2], out: [-3.4, -0.9, 1.5], scale: 0.5, rot: [0, 0, Q] }, { skill: 'sql', shape: S.sql, at: [-2.6, 0.9, -0.2], out: [-3.4, 1.7, -0.2], scale: 0.68, rot: [0, 0, Q] }, { skill: 'linux', shape: S.linux, at: [-0.95, -1.05, 0.85], out: [-1.2, -0.8, 2.6], scale: 0.6 }, { skill: 'data-modelling', shape: S.dataModelling, at: [0.9, 0.85, -0.7], out: [0.9, 1.9, -0.9], scale: 0.85 },
      { skill: 'pipelines', shape: S.pipelines, at: [0, -0.35, 0], out: [0, -0.35, 0.3] }, { skill: 'spark', shape: S.spark, at: [-0.85, 0.75, -0.6], out: [-1.1, 1.8, -0.8], scale: 0.9 }, { skill: 'cloud-data', shape: S.cloudData, at: [2.5, 0.1, -0.5], out: [3.7, 0.3, -0.5], scale: 1.05 },
    ],
  },
  'ml-engineer': {
    yaw: 0.5, wide: [0.12, 0, 0],
    parts: [
      { skill: 'python', shape: S.python, at: [2.05, -0.55, 0], out: [2.7, -0.7, 0], scale: 0.62, spin: ['x', 1] }, { skill: 'maths', shape: S.maths, at: [-1.72, -0.35, 0], out: [-2.9, -0.35, 0], spin: ['x', -1] }, { skill: 'pandas', shape: S.pandas, at: [0, 1.2, 0], out: [-1.3, 2, 0.2], rot: [-Q, 0, 0], scale: 0.95 }, { skill: 'machine-learning', shape: S.machineLearning, at: [0, 1.95, 0], out: [1.2, 2.7, 0.1], scale: 0.85 },
      { skill: 'deep-learning', shape: S.deepLearning, at: [0, 0, 0], out: [0, 0, 0] }, { skill: 'docker', shape: S.docker, at: [0, -1.35, 0], out: [0, -2.3, 0.4], scale: 0.9 }, { skill: 'mlops', shape: S.mlops, at: [2, 0.65, 0], out: [3.1, 1.1, 0], scale: 0.78, spin: ['x', 1.6] },
    ],
  },
  'ai-automation': {
    yaw: 0.42, wide: [0, 0, 0.05], tall: [0, 0, -Q], place: 'full',
    parts: row([['python', S.python, 1.9, ['x', 1]], ['sql', S.sql, 1.95, ['x', -1]], ['apis', S.apis, 1.7, ['x', 1]], ['prompting', S.prompting, 2.4], ['rag', S.rag, 1.5, ['x', -1]], ['agents', S.agents, 0.95, ['x', 1.4]], ['evals', S.evals, 0.95, ['x', -1]], ['automation', S.automation, 2, ['x', 1]]], 0.55),
  },
  'ai-engineer': {
    yaw: 0.45, wide: [0.08, 0, 0], body: S.robot,
    parts: [
      { skill: 'python', shape: S.python, at: [2.05, -1.3, 0.95], out: [3, -1.6, 1.6], scale: 0.42 }, { skill: 'apis', shape: S.apis, at: [1.5, 0.75, 0], out: [2.6, 1, 0], scale: 0.52 }, { skill: 'prompting', shape: S.prompting, at: [0, 0, 0], out: [0, 0, 1.9], scale: 0.98 }, { skill: 'rag', shape: S.rag, at: [0, -1.5, 0], out: [-1.7, -2, 0.6], scale: 0.5 },
      { skill: 'agents', shape: S.agents, at: [-1.5, 0.75, 0], out: [-2.6, 1, 0], scale: 0.55, spin: ['x', 1] }, { skill: 'evals', shape: S.evals, at: [0, 3.5, 0], out: [0, 4.2, 0], scale: 0.42 }, { skill: 'fine-tuning', shape: S.fineTuning, at: [-2.05, -1.35, 0.95], out: [-3, -1.6, 1.7], scale: 0.62 }, { skill: 'deployment', shape: S.deployment, at: [0, -3.5, 0.1], out: [0, -4.3, 0.1], scale: 0.72 },
    ],
  },
  'ai-infra': {
    yaw: 0.4, wide: [0.14, 0, 0], body: S.stand,
    parts: [
      { skill: 'linux', shape: S.linux, at: [2.7, -0.95, 0.85], out: [3.7, -0.8, 1.8], scale: 0.62 }, { skill: 'python', shape: S.python, at: [3.2, 0.25, -0.5], out: [4.4, 0.6, -0.5], scale: 0.42 }, { skill: 'docker', shape: S.docker, at: [-2.4, -1.2, 0.9], out: [-3.2, -1.1, 2.2], scale: 0.62 }, { skill: 'kubernetes', shape: S.kubernetes, at: [-1.75, 1.85, -0.5], out: [-2.6, 2.7, -0.5], scale: 0.55 },
      { skill: 'gpu', shape: S.gpu, at: [0, 0.1, -0.45], out: [0, 0.1, -0.45] }, { skill: 'model-serving', shape: S.modelServing, at: [0.2, -1.16, 0.75], out: [0.2, -1.1, 2.7], scale: 0.62 }, { skill: 'cloud-architecture', shape: S.cloudArchitecture, at: [0, 2.05, -0.45], out: [0, 3.1, -0.45], scale: 0.8 }, { skill: 'monitoring', shape: S.monitoring, at: [1.75, 1.78, -0.5], out: [2.5, 2.7, -0.5], scale: 0.55 },
    ],
  },
  fde: {
    yaw: 0.5, wide: [0.14, 0, 0], body: S.rover,
    parts: [
      { skill: 'python', shape: S.python, at: [-1.5, 0.75, 0], out: [-2.8, 1.3, 0], scale: 0.48, spin: ['x', 1] }, { skill: 'sql', shape: S.sql, at: [-0.35, 0.66, 0.5], out: [-0.9, 0.9, 2.1], scale: 0.36 }, { skill: 'apis', shape: S.apis, at: [2.2, 0.05, 0], out: [3.4, 0.2, 0], scale: 0.5 }, { skill: 'agents', shape: S.agents, at: [0.6, 0.72, 0.5], out: [1, 0.9, 2.2], scale: 0.4, spin: ['x', 1] },
      { skill: 'deployment', shape: S.deployment, at: [0, -1.28, 0], out: [0, -2.1, 0.2], scale: 1.05 }, { skill: 'industry', shape: S.industry, at: [-0.2, 1.02, -0.45], out: [-0.4, 2.6, -0.8], scale: 0.72 }, { skill: 'crm', shape: S.crm, at: [1.45, 1.35, 0.14], out: [2.5, 1.9, 0.9], scale: 0.5 }, { skill: 'prioritising', shape: S.checklist, at: [1.45, 2.98, 0], out: [1.6, 3.8, 0], scale: 0.5 },
    ],
  },
  mlops: {
    yaw: 0.4, wide: [0.2, 0, 0], body: S.conveyor,
    parts: [
      { skill: 'python', shape: S.python, at: [-2.9, 0.62, 0], out: [-4, 0.9, 0], scale: 0.48 }, { skill: 'git', shape: S.git, at: [-1.75, 0.62, 0.1], out: [-2.4, 0.9, 1.5], scale: 0.66 }, { skill: 'machine-learning', shape: S.machineLearning, at: [0, 0.85, 0.1], out: [0, 1, 1.9], scale: 0.78 }, { skill: 'docker', shape: S.docker, at: [1.7, 0.45, 0.2], out: [2.2, 0.6, 1.9], scale: 0.62 },
      { skill: 'cicd', shape: S.cicd, at: [0, 2.2, 0], out: [-0.9, 3.1, 0], scale: 0.42 }, { skill: 'mlops', shape: S.mlops, at: [3.6, -0.2, 0], out: [4.7, -0.3, 0], scale: 0.55, spin: ['x', 1] }, { skill: 'databricks', shape: S.databricks, at: [0, -1.1, 1.75], out: [0.2, -1.5, 2.9], scale: 0.6 }, { skill: 'monitoring', shape: S.monitoring, at: [0, 3.15, 0], out: [0.9, 3.9, 0], scale: 0.5 },
    ],
  },
  'analytics-engineer': {
    yaw: 0.35, wide: [0.1, 0, 0], body: S.telescope,
    parts: [
      { skill: 'sql', shape: S.sql, at: [-1.88, 0.51, 0], out: [-2.9, 0.15, 0], rot: [0, 0, 0.35], scale: 0.52 }, { skill: 'python', shape: S.python, at: [2, 1.93, 0], out: [3.1, 2.35, 0], rot: [0, 0, 0.35], scale: 0.86 }, { skill: 'git', shape: S.git, at: [0.05, 2.35, 0], out: [-0.2, 3.3, 0], rot: [0, 0, 0.35], scale: 0.52 }, { skill: 'data-modelling', shape: S.dataModelling, at: [0.05, -0.75, 0.62], out: [0.1, -0.6, 2.3], scale: 0.62 },
      { skill: 'pipelines', shape: S.pipelines, at: [0, -2.05, 1.25], out: [0, -2.7, 2], scale: 0.52 }, { skill: 'databricks', shape: S.databricks, at: [-2.2, -1.85, 0], out: [-3.3, -1.7, 0.4], scale: 0.66 }, { skill: 'power-bi', shape: S.powerBi, at: [2.3, -1.45, -0.2], out: [3.5, -1.4, 0.3], scale: 0.72 },
    ],
  },
  'business-analyst': {
    yaw: 0.42, wide: [0.22, 0, 0], body: S.briefcase,
    parts: [
      { skill: 'excel', shape: S.excel, at: [-1.05, 1.42, -1.25], out: [-1.9, 2.2, -0.9], rot: [-0.28, 0, 0], scale: 0.92 }, { skill: 'sql', shape: S.sql, at: [-1.65, 0.12, 0.45], out: [-2.9, 0.3, 1.6], scale: 0.38 }, { skill: 'statistics', shape: S.statistics, at: [0.15, 0.2, 0.62], out: [0.1, 0.3, 2.7], scale: 0.52 }, { skill: 'power-bi', shape: S.powerBi, at: [1.05, 1.42, -1.25], out: [1.9, 2.2, -0.9], rot: [-0.28, 0, 0], scale: 0.62 },
      { skill: 'industry', shape: S.industry, at: [-0.75, 0.42, -0.35], out: [-1.1, 1, 0.9], scale: 0.7 }, { skill: 'crm', shape: S.crm, at: [1.45, 0.25, 0.4], out: [2.8, 0.4, 1.6], scale: 0.62 }, { skill: 'prioritising', shape: S.checklist, at: [0.75, 0.42, -0.4], out: [1.2, 1.1, 0.9], scale: 0.62 }, { skill: 'data-story', shape: S.dataStory, at: [0, 3.2, -1.95], out: [0, 4, -1.95], scale: 0.7 },
    ],
  },
  devops: {
    yaw: 0.45, wide: [0.08, 0, 0], body: S.launchPad,
    parts: [
      { skill: 'linux', shape: S.linux, at: [1.7, -1.95, 0.55], out: [2.6, -1.9, 1], scale: 0.72 }, { skill: 'git', shape: S.git, at: [-1.7, -0.6, 0.45], out: [-2.6, -0.6, 0.8], scale: 0.6 }, { skill: 'networking', shape: S.networking, at: [-1.7, 2.7, 0], out: [-2.4, 3.2, 0], scale: 0.6 }, { skill: 'docker', shape: S.docker, at: [-0.4, -2.35, 1], out: [-0.6, -2.3, 2.3], scale: 0.5 },
      { skill: 'cicd', shape: S.cicd, at: [0, -1.1, 0], out: [0, -1.3, 0] }, { skill: 'kubernetes', shape: S.kubernetes, at: [0, 0.55, 0], out: [0, 0.95, 0] }, { skill: 'terraform', shape: S.terraform, at: [1.95, -2.25, -0.65], out: [2.9, -2.2, -1.1], scale: 0.6 }, { skill: 'monitoring', shape: S.monitoring, at: [0, 2.15, 0], out: [0, 3.1, 0] },
    ],
  },
  cloud: {
    yaw: 0.45, wide: [0.18, 0, 0.12],
    parts: [
      { skill: 'networking', shape: S.networking, at: [0, 1.5, 0], out: [0, 2.6, 0], scale: 0.62 }, { skill: 'linux', shape: S.linux, at: [-0.15, -0.5, 0.78], out: [-1.7, -1.3, 1.9], scale: 0.45 }, { skill: 'cloud-core', shape: S.cloudCore, at: [0, 0, 0], out: [0, 0, 0] }, { skill: 'cloud-security', shape: S.cloudSecurity, at: [0.25, 0.7, 0.9], out: [0.7, 0.9, 2.3], scale: 0.7 },
      { skill: 'docker', shape: S.docker, at: [0, -1.12, 0], out: [0.6, -2, 0], scale: 0.6 }, { skill: 'terraform', shape: S.terraform, at: [0, 0, -1.05], out: [-0.4, 0.6, -2.4], scale: 0.62 }, { skill: 'cloud-cost', shape: S.cloudCost, at: [0, 0, 0], out: [0, 0, -0.9] },
    ],
  },
  cybersecurity: {
    yaw: 0.6, wide: [0.08, 0, 0], tall: [-0.8, 0, 0],
    parts: [
      { skill: 'networking', shape: S.networking, at: [0, 0, -0.75], out: [-1.9, 0.7, -2.8], scale: 0.85 }, { skill: 'linux', shape: S.linux, at: [0.65, -0.6, -0.55], out: [-2.6, -1.2, -1.7], scale: 0.75 }, { skill: 'python', shape: S.python, at: [-0.6, 0.55, -0.6], out: [-1.7, 2.3, -1.6], scale: 0.5 },
      { skill: 'web-security', shape: S.webSecurity, at: [0, 0, 0], out: [0, 0, 0] }, { skill: 'cryptography', shape: S.cryptography, at: [0, 0, 0.05], out: [0, 0, 1.6], spin: ['z', 0.5] }, { skill: 'security-testing', shape: S.securityTesting, at: [0, 0, 0.45], out: [0, 0, 3], spin: ['z', -1] }, { skill: 'security-monitoring', shape: S.securityMonitoring, at: [0, 3.2, 0], out: [0, 3.5, 0] },
    ],
  },
  qa: {
    yaw: 0.45, wide: [0.18, 0, 0], body: S.car,
    parts: [
      { skill: 'testing-basics', shape: S.testingBasics, at: [0.3, 0, 0], out: [0.5, -0.6, 0] }, { skill: 'sql', shape: S.sql, at: [-2.3, 0.35, 0.65], out: [-3.3, 0.6, 0.9], scale: 0.34 }, { skill: 'git', shape: S.git, at: [-2.3, 0.65, -0.6], out: [-3.3, 1.3, -1.1], scale: 0.6 }, { skill: 'api-testing', shape: S.apis, at: [1.72, 0.5, 0], out: [2.1, 0.6, 0.6], scale: 0.42 },
      { skill: 'python', shape: S.python, at: [-1.75, 0.5, 0], out: [-2.1, 0.55, 1.9], scale: 0.4 }, { skill: 'browser-testing', shape: S.browserTesting, at: [1.65, 1.02, 0.78], out: [1.5, 1.6, 2.6] }, { skill: 'load-testing', shape: S.loadTesting, at: [-0.15, 2.32, 0], out: [0.9, 3.2, 0] },
    ],
  },
  'ui-ux': {
    yaw: 0.68, wide: [0.12, 0, 0], tall: [-0.8, 0, 0],
    parts: [
      { skill: 'user-research', shape: S.userResearch, at: [-0.15, -0.05, 1.05], out: [-0.15, -0.05, 2.6] }, { skill: 'ux-flows', shape: S.uxFlows, at: [-0.15, -0.05, 0.45], out: [-0.15, -0.05, 1.35] }, { skill: 'wireframes', shape: S.wireframes, at: [-0.1, 0, -0.45], out: [0.3, -2.1, 0.3] }, { skill: 'visual-design', shape: S.visualDesign, at: [-0.15, -0.05, 1.72], out: [-0.15, -0.05, 4] },
      { skill: 'figma', shape: S.figma, at: [0, 1.36, 0], out: [0, 2, 0.1] }, { skill: 'design-systems', shape: S.designSystems, at: [0, 0, 0], out: [0, 0, 0] }, { skill: 'usability-testing', shape: S.usabilityTesting, at: [-0.15, 1.5, 0], out: [-0.15, 2.9, 0] },
    ],
  },
  product: {
    yaw: 0.6, wide: [0.05, 0, 0], tall: [-0.7, 0, 0],
    parts: [
      { skill: 'product-research', shape: S.productResearch, at: [0, 0, 0.36], out: [0, 0, 3] }, { skill: 'product-strategy', shape: S.productStrategy, at: [0, 0, 0], out: [0, 0, -1.1] }, { skill: 'prioritising', shape: S.prioritising, at: [0, 0, 0.28], out: [0, 0, 2.1] },
      { skill: 'agile', shape: S.agile, at: [0, 0, 0.02], out: [0, 0, 0.1] }, { skill: 'product-metrics', shape: S.productMetrics, at: [0, 0, 0.18], out: [0, 0, 1.15] }, { skill: 'stakeholders', shape: S.stakeholders, at: [0, 0, 0], out: [0, 0, -2.2] },
    ],
  },
};

function join(list: Geo[]): Geo {
  const flat = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const name of Object.keys(n.attributes)) if (name !== 'position' && name !== 'normal') n.deleteAttribute(name);
    return n;
  });
  const merged = mergeGeometries(flat);
  const result = toCreasedNormals(merged, 0.55);
  for (const g of new Set([...list, ...flat, merged])) if (g !== result) g.dispose();
  return result;
}

export function build(raw: Raw, scale = 1, rot: P3 = [0, 0, 0]): { meshes: [Finish, Geo][]; box: THREE.Box3 } {
  const matrix = new THREE.Matrix4().compose(new THREE.Vector3(), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(scale, scale, scale));
  const bounds = new THREE.Box3();
  const meshes = (Object.entries(raw) as [Finish, Geo[]][]).filter(([, list]) => list.length).map(([finish, list]): [Finish, Geo] => {
    const g = join(list).applyMatrix4(matrix);
    g.computeBoundingBox();
    bounds.union(g.boundingBox!);
    return [finish, g];
  });
  return { meshes, box: bounds };
}

export function buildModel(slug: string): BuiltModel {
  const { parts, body, ...rest } = models[slug];
  const shell = body ? build(body()) : null;
  return {
    ...rest,
    body: shell?.meshes ?? [],
    bodyBox: shell?.box ?? null,
    parts: parts.map((p) => ({ skill: p.skill, at: new THREE.Vector3(...p.at), out: new THREE.Vector3(...p.out), spin: p.spin, mark: marks[p.skill] ? new THREE.Vector3(...marks[p.skill]).multiplyScalar(p.scale ?? 1).applyEuler(new THREE.Euler(...(p.rot ?? [0, 0, 0]))) : null, ...build(p.shape(), p.scale, p.rot) })),
  };
}
