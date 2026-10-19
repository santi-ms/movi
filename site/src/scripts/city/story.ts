import { BufferGeometry, DoubleSide, Float32BufferAttribute, MathUtils, Mesh, MeshBasicMaterial, Vector3, type CurvePath } from 'three';
import { createCar, createPin, createStart } from './car';
import { poseAt, roundedPath } from './route';
import { createStage, stillMode } from './stage';
import { buildWorld } from './world';

// Recorrido: el auto sale de un punto y llega al pin; la ruta amarilla se dibuja a medida que avanza y la cámara lo sigue.
const WAYPOINTS = [
  [-25, 20],
  [-25, 5],
  [-5, 5],
  [-5, -15],
  [15, -15],
  [23, -15],
].map(([x, z]) => new Vector3(x, 0, z));

const DRIVE_END = 0.88; // hasta acá avanza el auto; después la cámara se aleja para mostrar todo el recorrido
const STOP_BEFORE = 4.4; // el auto frena a esta distancia del pin

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const backOut = (s: number) => 1 + 2.4 * Math.pow(s - 1, 3) + 1.4 * Math.pow(s - 1, 2);

/** Cinta plana pegada al asfalto que sigue el recorrido; `drawTo` muestra solo el tramo ya hecho. */
function ribbon(path: CurvePath<Vector3>, width: number, y: number, color: number, opacity = 1) {
  const samples = 360;
  const positions: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const p = path.getPointAt(u);
    const a = path.getPointAt(Math.max(0, u - 0.004));
    const b = path.getPointAt(Math.min(1, u + 0.004));
    const tx = b.x - a.x;
    const tz = b.z - a.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = (-tz / len) * (width / 2);
    const nz = (tx / len) * (width / 2);
    positions.push(p.x + nx, y, p.z + nz, p.x - nx, y, p.z - nz);
    if (i < samples) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  const mesh = new Mesh(
    geometry,
    new MeshBasicMaterial({ color, transparent: opacity < 1, opacity, side: DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  );
  return {
    mesh,
    drawTo: (u: number) => geometry.setDrawRange(0, Math.floor(clamp01(u) * samples) * 6),
  };
}

export type Story = {
  /** 0 = el auto en el punto de partida, 1 = llegó y se ve todo el recorrido. */
  setProgress: (p: number) => void;
  dispose: () => void;
};

export function mountStory(canvas: HTMLCanvasElement, { reduced }: { reduced: boolean }): Story {
  const animated = !reduced && !stillMode();
  const stage = createStage(canvas, { fov: 24, animated });
  const path = roundedPath(WAYPOINTS, 3, false);
  const length = path.getLength();
  const world = buildWorld({ avoid: [path] });
  stage.scene.add(world.group);

  const full = ribbon(path, 1.3, 0.035, 0xffffff, 0.3);
  const done = ribbon(path, 1.3, 0.06, 0xffc915);
  full.drawTo(1);
  stage.scene.add(full.mesh, done.mesh);

  const start = createStart();
  const startPoint = path.getPointAt(0);
  start.position.set(startPoint.x, 0, startPoint.z);
  stage.scene.add(start);

  const end = path.getPointAt(1);
  const pin = createPin();
  pin.group.position.set(end.x, 0, end.z);
  pin.pulse.position.set(end.x, 0.07, end.z);
  stage.scene.add(pin.group, pin.pulse);

  const car = createCar();
  car.scale.setScalar(1.5);
  stage.scene.add(car);
  const carEnd = 1 - STOP_BEFORE / length;

  const center = new Vector3(-1, 0, 2);
  const pose = { position: new Vector3(), yaw: 0 };
  let progress = reduced ? 1 : 0;
  const cam = { tx: 0, tz: 0, dist: 1, az: 0, el: 0 };

  const desired = () => {
    const drive = clamp01(progress / DRIVE_END);
    const carU = carEnd * (drive * 0.8 + 0.2 * smooth(0, 1, drive));
    poseAt(path, carU, false, pose);
    const overview = smooth(DRIVE_END - 0.04, 1, progress);
    return {
      carU,
      overview,
      tx: MathUtils.lerp(pose.position.x, center.x, 0.3 + 0.7 * overview),
      tz: MathUtils.lerp(pose.position.z, center.z, 0.3 + 0.7 * overview),
      dist: stage.fitDistance(MathUtils.lerp(22, 34, overview)),
      az: MathUtils.lerp(20, 46, progress),
      el: MathUtils.lerp(50, 55, progress),
    };
  };

  const applyCamera = () => {
    const az = MathUtils.degToRad(cam.az);
    const el = MathUtils.degToRad(cam.el);
    stage.camera.position.set(cam.tx + Math.sin(az) * Math.cos(el) * cam.dist, Math.sin(el) * cam.dist, cam.tz + Math.cos(az) * Math.cos(el) * cam.dist);
    stage.camera.lookAt(cam.tx, 0, cam.tz);
  };

  const update = (time: number, snap: boolean, dt = 0) => {
    const d = desired();
    car.position.copy(pose.position);
    car.rotation.y = pose.yaw;
    const drawU = progress < DRIVE_END ? d.carU : MathUtils.lerp(d.carU, 1, smooth(DRIVE_END, DRIVE_END + 0.07, progress));
    done.drawTo(drawU);

    const pinScale = Math.max(0.0001, backOut(clamp01((progress - 0.86) / 0.1)));
    pin.group.scale.setScalar(pinScale * 1.5);
    pin.group.position.y = Math.sin(time * 2.4) * 0.16 * (pinScale > 0.9 ? 1 : 0);
    const phase = (time % 1.7) / 1.7;
    pin.pulse.scale.setScalar(pinScale > 0.05 ? 0.62 + phase * 0.5 : 0.0001);
    (pin.pulse.material as MeshBasicMaterial).opacity = 0.85 * (1 - phase) * clamp01(pinScale);

    const k = snap ? 1 : 1 - Math.exp(-dt * 5);
    cam.tx += (d.tx - cam.tx) * k;
    cam.tz += (d.tz - cam.tz) * k;
    cam.dist += (d.dist - cam.dist) * k;
    cam.az += (d.az - cam.az) * k;
    cam.el += (d.el - cam.el) * k;
    applyCamera();
  };

  const snapNow = () => {
    update(0.4, true);
    stage.render();
  };
  stage.onResize(() => {
    // Al cambiar la forma del lienzo cambia la distancia ideal: se salta directo, sin suavizar
    update(0.4, true);
  });

  if (animated) {
    update(0, true);
    stage.onFrame((dt, time) => update(time, false, dt));
    stage.start();
  } else {
    snapNow();
    stage.onResize(snapNow);
  }

  if (stillMode()) {
    const w = window as unknown as { __movi3d?: Record<string, { snapshot: (p?: number) => string }> };
    w.__movi3d = { ...w.__movi3d, story: { snapshot: (p = 1) => { progress = p; update(0.4, true); stage.render(); return canvas.toDataURL('image/png'); } } };
  }

  return {
    setProgress: (p) => {
      progress = clamp01(p);
      if (!animated) snapNow();
    },
    dispose: () => {
      stage.dispose();
      world.dispose();
    },
  };
}
