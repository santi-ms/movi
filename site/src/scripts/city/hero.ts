import { gsap } from 'gsap';
import { Group, MathUtils, MeshBasicMaterial, Vector3 } from 'three';
import { createCar, createPin } from './car';
import { poseAt, roundedPath } from './route';
import { createStage, stillMode } from './stage';
import { buildWorld, N, roadLine } from './world';

// Portada: la ciudad flota sobre el amarillo, un auto da la vuelta por la avenida de afuera y frena a buscar a alguien.
const EDGE = roadLine(N);
const LOOP = [new Vector3(EDGE, 0, EDGE), new Vector3(EDGE, 0, -EDGE), new Vector3(-EDGE, 0, -EDGE), new Vector3(-EDGE, 0, EDGE)];

const LAP = 16; // segundos que tarda una vuelta completa
const DWELL = 2.4; // segundos que espera al pasajero
const BEHIND = 0.42; // parte de la vuelta que recorre frenando hacia la parada

const easeOut = (s: number) => 1 - (1 - s) * (1 - s);
const easeIn = (s: number) => s * s;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const backOut = (s: number) => 1 + 2.4 * Math.pow(s - 1, 3) + 1.4 * Math.pow(s - 1, 2);

export type Hero = {
  /** 0 = portada a la vista, 1 = ya salió de pantalla: la cámara gira y se aleja. */
  setScroll: (p: number) => void;
  dispose: () => void;
};

export function mountHero(canvas: HTMLCanvasElement, { reduced }: { reduced: boolean }): Hero {
  const animated = !reduced && !stillMode();
  const stage = createStage(canvas, { fov: 24, animated });
  const path = roundedPath(LOOP, 3.2, true);
  const length = path.getLength();
  const world = buildWorld({ avoid: [path] });
  stage.scene.add(world.group);

  // Parada: el auto frena sobre la avenida de la derecha y el pin queda unos metros más adelante
  let stopU = 0;
  let best = Infinity;
  for (let i = 0; i < 800; i++) {
    const p = path.getPointAt(i / 800);
    const d = Math.hypot(p.x - EDGE, p.z - 6);
    if (d < best) {
      best = d;
      stopU = i / 800;
    }
  }
  const startU = stopU - BEHIND;
  const TA = LAP * BEHIND;
  const TC = LAP * (1 - BEHIND);
  const cycle = LAP + DWELL;

  const carHolder = new Group();
  const car = createCar();
  car.scale.setScalar(1.7);
  carHolder.add(car);
  stage.scene.add(carHolder);

  const pin = createPin();
  const pinPoint = path.getPointAt((stopU + 4.6 / length) % 1);
  pin.group.position.set(pinPoint.x, 0, pinPoint.z);
  pin.pulse.position.set(pinPoint.x, 0.06, pinPoint.z);
  pin.pulse.scale.setScalar(0.62);
  stage.scene.add(pin.group, pin.pulse);

  const intro = { az: animated ? 44 : 0, zoom: animated ? 0.3 : 0, pin: animated ? 0 : 1 };
  const view = { scroll: 0, px: 0, py: 0, pxs: 0, pys: 0 };

  const placeCamera = () => {
    const dist = stage.fitDistance(39) * (1 + intro.zoom + view.scroll * 0.22);
    const az = MathUtils.degToRad(38 + intro.az + view.scroll * 30 + view.pxs * 5);
    const el = MathUtils.degToRad(35 + view.scroll * 8 - view.pys * 2.5);
    stage.camera.position.set(Math.sin(az) * Math.cos(el) * dist, Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
    stage.camera.lookAt(0, 0.5 + view.scroll * 4, 0);
  };

  // Pose del auto y del pin en el segundo `k` del ciclo (vuelta + espera)
  const pose = { position: new Vector3(), yaw: 0 };
  const apply = (k: number, time: number) => {
    let u: number;
    if (k < TA) u = startU + BEHIND * easeOut(k / TA);
    else if (k < TA + DWELL) u = stopU;
    else u = stopU + (1 - BEHIND) * easeIn((k - TA - DWELL) / TC);
    poseAt(path, u, true, pose);
    car.position.copy(pose.position);
    car.rotation.y = pose.yaw;
    // El pin desaparece cuando sube el pasajero y vuelve a aparecer antes de la próxima vuelta
    const gone = TA + DWELL * 0.55;
    let cycleScale = 1;
    if (k > gone) cycleScale = 1 - easeIn(clamp01((k - gone) / 0.45));
    if (k > cycle - 3.2) cycleScale = Math.max(cycleScale, backOut(clamp01((k - (cycle - 3.2)) / 0.9)));
    const s = Math.max(0.0001, cycleScale * intro.pin);
    pin.group.scale.setScalar(s * 1.6);
    pin.group.position.y = Math.sin(time * 2.4) * 0.16 * (s > 0.9 ? 1 : 0);
    const phase = (time % 1.7) / 1.7;
    pin.pulse.scale.setScalar(s > 0.05 ? 0.62 + phase * 0.5 : 0.0001);
    (pin.pulse.material as MeshBasicMaterial).opacity = 0.85 * (1 - phase) * clamp01(s);
  };

  if (animated) {
    world.rings.forEach((ring, i) => {
      ring.scale.y = 0.001;
      gsap.to(ring.scale, { y: 1, duration: 1.2, ease: 'back.out(1.3)', delay: 0.15 + i * 0.22 });
    });
    world.trees.scale.y = 0.001;
    gsap.to(world.trees.scale, { y: 1, duration: 0.9, ease: 'back.out(2)', delay: 0.8 });
    gsap.to(intro, { az: 0, zoom: 0, duration: 2.6, ease: 'power3.out' });
    carHolder.position.y = 18;
    carHolder.visible = false; // no flota en el aire mientras espera: aparece al empezar a caer
    gsap.to(carHolder.position, { y: 0, duration: 1.1, ease: 'bounce.out', delay: 1.0, onStart: () => (carHolder.visible = true) });
    gsap.to(intro, { pin: 1, duration: 0.8, ease: 'back.out(2)', delay: 1.6 });

    const startAt = performance.now() / 1000 + 1.0;
    stage.onFrame((dt, time) => {
      view.pxs += (view.px - view.pxs) * Math.min(1, dt * 3.5);
      view.pys += (view.py - view.pys) * Math.min(1, dt * 3.5);
      placeCamera();
      apply(Math.max(0, time - startAt) % cycle, time);
    });
    if (matchMedia('(pointer: fine)').matches) {
      window.addEventListener(
        'pointermove',
        (e) => {
          view.px = (e.clientX / window.innerWidth - 0.5) * 2;
          view.py = (e.clientY / window.innerHeight - 0.5) * 2;
        },
        { passive: true },
      );
    }
    stage.start();
  } else {
    // Quieta: el auto parado junto al pin, la cámara fija
    const frame = () => {
      placeCamera();
      apply(TA + 0.35, 0.4);
      stage.render();
    };
    stage.onResize(frame);
    frame();
  }
  stage.onResize(placeCamera);
  placeCamera();

  if (stillMode()) {
    const w = window as unknown as { __movi3d?: Record<string, { snapshot: () => string }> };
    w.__movi3d = { ...w.__movi3d, hero: { snapshot: () => { placeCamera(); apply(TA + 0.35, 0.4); stage.render(); return canvas.toDataURL('image/png'); } } };
  }

  return {
    setScroll: (p) => {
      view.scroll = p;
      if (!animated) {
        placeCamera();
        stage.render();
      }
    },
    dispose: () => {
      stage.dispose();
      world.dispose();
    },
  };
}
