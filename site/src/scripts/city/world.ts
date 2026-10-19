import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshLambertMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  type Curve,
  type Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Ciudad de juguete armada con código: una cuadrícula de 5×5 manzanas sobre una baldosa flotante, con la paleta de MOVI.
export const N = 5; // manzanas por lado
export const PITCH = 10; // distancia entre los ejes de dos calles
export const ROAD = 3; // ancho de calle
export const BLOCK = PITCH - ROAD; // lado de una manzana
export const SLAB = 0.25; // alto de la vereda sobre el asfalto
export const HALF = (N * PITCH) / 2 + ROAD / 2; // mitad de la baldosa
/** Eje de la calle `i` (0 a N), en unidades de la escena. */
export const roadLine = (i: number) => (i - N / 2) * PITCH;

export const colors = { yellow: 0xffc915, ink: 0x0e0f13, asphalt: 0x2b2d35, cream: 0xf1e8cb } as const;

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Le pone color por vértice a una pieza para poder unirla con las demás en una sola malla. */
function tint<T extends BufferGeometry>(geo: T, hex: number): T {
  const color = new Color(hex);
  const count = geo.attributes.position.count;
  const data = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    data[i * 3] = color.r;
    data[i * 3 + 1] = color.g;
    data[i * 3 + 2] = color.b;
  }
  geo.setAttribute('color', new BufferAttribute(data, 3));
  return geo;
}

/** Ajusta las coordenadas de textura de una caja para que las ventanas tengan siempre el mismo tamaño. */
function windowUv(geo: BoxGeometry, w: number, h: number, d: number) {
  const uv = geo.attributes.uv as BufferAttribute;
  const dims: Array<[number, number] | null> = [[d, h], [d, h], null, null, [w, h], [w, h]]; // +x, -x, +y, -y, +z, -z
  dims.forEach((dim, face) => {
    for (let k = 0; k < 4; k++) {
      const i = face * 4 + k;
      if (!dim) uv.setXY(i, 0.04, 0.04); // techo: solo pared lisa
      else uv.setXY(i, uv.getX(i) * dim[0], (uv.getY(i) * dim[1]) / 1.2);
    }
  });
}

function windowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, size, size);
  const glass = g.createLinearGradient(0, 14, 0, 50);
  glass.addColorStop(0, '#a3b1c4');
  glass.addColorStop(1, '#6f7e93');
  g.fillStyle = glass;
  g.fillRect(13, 14, 38, 36);
  g.fillStyle = '#00000024';
  g.fillRect(13, 49, 38, 2);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** Sombra suave y redonda que se pone debajo de la baldosa para que parezca flotar. */
export function radialShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d')!;
  const fade = g.createRadialGradient(64, 64, 8, 64, 64, 62);
  fade.addColorStop(0, '#0e0f136b');
  fade.addColorStop(0.55, '#0e0f1333');
  fade.addColorStop(1, '#0e0f1300');
  g.fillStyle = fade;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}

const WALLS: Array<[number, number]> = [
  [0xffffff, 0.22],
  [0xf4ecd2, 0.2],
  [0xe2d9bd, 0.14],
  [0x1f212a, 0.16],
  [0x353845, 0.08],
  [0xc9d3dc, 0.1],
  [0xffc915, 0.06],
];
const pickWall = (r: number) => {
  let acc = 0;
  for (const [hex, weight] of WALLS) {
    acc += weight;
    if (r <= acc) return hex;
  }
  return WALLS[0][0];
};

export type World = {
  group: Group;
  /** Edificios por anillo (de adentro hacia afuera): al aparecer suben escalonados. */
  rings: Group[];
  trees: Group;
  dispose: () => void;
};

type Options = {
  seed?: number;
  /** Recorridos por donde pasa el auto: los edificios que los bordean quedan bajos para que se vea la calle. */
  avoid?: Curve<Vector3>[];
};

export function buildWorld({ seed = 7, avoid = [] }: Options = {}): World {
  const rnd = mulberry32(seed);
  const group = new Group();

  // Puntos de los recorridos para medir qué tan cerca queda cada edificio.
  const corridor: Array<[number, number]> = [];
  avoid.forEach((curve) => {
    for (let i = 0; i <= 240; i++) {
      const p = curve.getPoint(i / 240);
      corridor.push([p.x, p.z]);
    }
  });
  const nearRoute = (x: number, z: number, within: number) => corridor.some(([cx, cz]) => Math.hypot(cx - x, cz - z) < within);

  // Baldosa (el asfalto) y veredas de las manzanas
  const asphalt = new MeshLambertMaterial({ color: colors.asphalt });
  const tile = new Mesh(new RoundedBoxGeometry(HALF * 2, 1.4, HALF * 2, 3, 2.4), asphalt);
  tile.position.y = -0.7;
  tile.receiveShadow = true;
  group.add(tile);

  const slabParts: BufferGeometry[] = [];
  const dashParts: BufferGeometry[] = [];
  const trunkParts: BufferGeometry[] = [];
  const leafParts: BufferGeometry[] = [];
  const ringParts: BufferGeometry[][] = [[], [], []];

  const leaf = [0x3fa46b, 0x58bd79, 0x2f8a5b];
  const addTree = (x: number, z: number, scale = 1) => {
    const trunk = tint(new CylinderGeometry(0.11 * scale, 0.16 * scale, 0.9 * scale, 6), 0x6b4f2d);
    trunk.translate(x, 0.45 * scale, z);
    trunkParts.push(trunk);
    const crown = tint(new IcosahedronGeometry((0.62 + rnd() * 0.25) * scale, 0), leaf[Math.floor(rnd() * leaf.length)]);
    crown.scale(1, 1.15, 1);
    crown.translate(x, 1.25 * scale, z);
    leafParts.push(crown);
  };

  const addBox = (parts: BufferGeometry[], w: number, h: number, d: number, x: number, y: number, z: number, hex: number) => {
    const box = new BoxGeometry(w, h, d);
    windowUv(box, w, h, d);
    tint(box, hex);
    box.translate(x, y + h / 2, z);
    parts.push(box);
  };

  const maxDist = Math.hypot(roadLine(N) - PITCH / 2, roadLine(N) - PITCH / 2);
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const cx = roadLine(i) + PITCH / 2;
      const cz = roadLine(j) + PITCH / 2;
      const dist = Math.hypot(cx, cz);
      const centrality = Math.max(0, 1 - dist / maxDist);
      const ring = dist < 11 ? 0 : dist < 21 ? 1 : 2;
      const park = dist > 9 && rnd() < 0.17;

      const slab = tint(new RoundedBoxGeometry(BLOCK, SLAB * 2, BLOCK, 2, 0.35), park ? 0xcfe3b0 : colors.cream);
      slab.translate(cx, 0, cz); // la mitad de abajo queda enterrada en la baldosa
      slabParts.push(slab);

      if (park) {
        for (let a = -1; a <= 1; a++) {
          for (let b = -1; b <= 1; b++) {
            if (rnd() < 0.3) continue;
            addTree(cx + a * 1.9 + (rnd() - 0.5) * 0.7, cz + b * 1.9 + (rnd() - 0.5) * 0.7, 0.85 + rnd() * 0.5);
          }
        }
        continue;
      }

      // Lotes: un edificio grande, dos o cuatro
      const inner = BLOCK - 1.6;
      const lots: Array<{ x: number; z: number; w: number; d: number }> = [];
      const layout = rnd();
      if (layout < 0.35) lots.push({ x: cx, z: cz, w: inner, d: inner });
      else if (layout < 0.62) {
        const w = (inner - 0.4) / 2;
        if (rnd() < 0.5) lots.push({ x: cx - (w + 0.4) / 2, z: cz, w, d: inner }, { x: cx + (w + 0.4) / 2, z: cz, w, d: inner });
        else lots.push({ x: cx, z: cz - (w + 0.4) / 2, w: inner, d: w }, { x: cx, z: cz + (w + 0.4) / 2, w: inner, d: w });
      } else {
        const s = (inner - 0.4) / 2;
        for (const a of [-1, 1]) for (const b of [-1, 1]) lots.push({ x: cx + (a * (s + 0.4)) / 2, z: cz + (b * (s + 0.4)) / 2, w: s, d: s });
      }

      for (const lot of lots) {
        const tall = 1.5 + rnd() * 2.2 + Math.pow(centrality, 1.4) * (3.2 + rnd() * 4.2);
        const h = nearRoute(lot.x, lot.z, 7) ? Math.min(tall, 1.5 + rnd() * 0.8) : tall;
        const wall = pickWall(rnd());
        addBox(ringParts[ring], lot.w, h, lot.d, lot.x, SLAB, lot.z, wall);
        // Terraza o tanque en el techo
        if (h > 2.6 && rnd() < 0.55) {
          const rw = lot.w * (0.35 + rnd() * 0.25);
          const rd = lot.d * (0.35 + rnd() * 0.25);
          addBox(ringParts[ring], rw, 0.45 + rnd() * 0.5, rd, lot.x + (rnd() - 0.5) * lot.w * 0.3, SLAB + h, lot.z + (rnd() - 0.5) * lot.d * 0.3, rnd() < 0.5 ? 0x1f212a : 0xf4ecd2);
        }
      }

      // Árboles en la vereda
      if (rnd() < 0.5) {
        const edge = BLOCK / 2 - 0.42;
        const n = 2 + Math.floor(rnd() * 3);
        for (let k = 0; k < n; k++) {
          const side = Math.floor(rnd() * 4);
          const t = (rnd() - 0.5) * (BLOCK - 1.6);
          const x = side < 2 ? (side === 0 ? -edge : edge) : t;
          const z = side < 2 ? t : side === 2 ? -edge : edge;
          addTree(cx + x, cz + z, 0.7 + rnd() * 0.3);
        }
      }
    }
  }

  // Rayas del medio de cada calle (se saltean las esquinas)
  const crossing = (v: number) => Array.from({ length: N + 1 }, (_, k) => roadLine(k)).some((line) => Math.abs(v - line) < ROAD / 2 + 0.7);
  for (let k = 0; k <= N; k++) {
    for (let s = -HALF + 1.5; s < HALF - 1; s += 3) {
      if (crossing(s)) continue;
      dashParts.push(tint(new BoxGeometry(0.16, 0.02, 1.4).translate(roadLine(k), 0.012, s), 0xe9dfb7));
      dashParts.push(tint(new BoxGeometry(1.4, 0.02, 0.16).translate(s, 0.012, roadLine(k)), 0xe9dfb7));
    }
  }

  const plain = new MeshLambertMaterial({ vertexColors: true });
  const slabs = new Mesh(mergeGeometries(slabParts)!, plain);
  slabs.receiveShadow = true;
  group.add(slabs);
  group.add(new Mesh(mergeGeometries(dashParts)!, new MeshLambertMaterial({ vertexColors: true })));

  const windows = windowTexture();
  const wallMaterial = new MeshLambertMaterial({ vertexColors: true, map: windows });
  const rings = ringParts.map((parts) => {
    const holder = new Group();
    if (parts.length) {
      const mesh = new Mesh(mergeGeometries(parts)!, wallMaterial);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      holder.add(mesh);
    }
    group.add(holder);
    return holder;
  });

  const trees = new Group();
  trees.position.y = SLAB;
  const trunks = new Mesh(mergeGeometries(trunkParts)!, plain);
  const crowns = new Mesh(mergeGeometries(leafParts)!, plain);
  trunks.castShadow = crowns.castShadow = true;
  trees.add(trunks, crowns);
  group.add(trees);

  return {
    group,
    rings,
    trees,
    dispose: () => {
      group.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
        }
      });
      windows.dispose();
    },
  };
}
