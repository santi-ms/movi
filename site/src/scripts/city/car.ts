import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { colors } from './world';

/** Auto amarillo de MOVI, mirando hacia +x. Las ruedas apoyan en y = 0. */
export function createCar() {
  const g = new Group();
  const paint = new MeshLambertMaterial({ color: colors.yellow });
  const glass = new MeshLambertMaterial({ color: 0x15171d });
  const white = new MeshBasicMaterial({ color: 0xffffff });
  const red = new MeshBasicMaterial({ color: 0xff5448 });

  const body = new Mesh(new RoundedBoxGeometry(2.7, 0.78, 1.4, 3, 0.26), paint);
  body.position.y = 0.66;
  const cabin = new Mesh(new RoundedBoxGeometry(1.45, 0.62, 1.22, 3, 0.2), glass);
  cabin.position.set(-0.18, 1.2, 0);
  const roof = new Mesh(new RoundedBoxGeometry(1.3, 0.13, 1.12, 2, 0.05), paint);
  roof.position.set(-0.18, 1.55, 0);
  const sign = new Mesh(new RoundedBoxGeometry(0.5, 0.17, 0.26, 2, 0.05), white);
  sign.position.set(-0.18, 1.72, 0);
  g.add(body, cabin, roof, sign);

  const wheelGeo = new CylinderGeometry(0.34, 0.34, 0.3, 16);
  wheelGeo.rotateX(Math.PI / 2);
  for (const x of [-0.88, 0.88]) {
    for (const z of [-0.7, 0.7]) {
      const wheel = new Mesh(wheelGeo, glass);
      wheel.position.set(x, 0.34, z);
      g.add(wheel);
    }
  }
  for (const z of [-0.45, 0.45]) {
    const head = new Mesh(new BoxGeometry(0.08, 0.17, 0.3), white);
    head.position.set(1.36, 0.74, z);
    const tail = new Mesh(new BoxGeometry(0.08, 0.14, 0.3), red);
    tail.position.set(-1.36, 0.74, z);
    g.add(head, tail);
  }
  g.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = true;
  });
  return g;
}

/** Pin de destino: esfera negra con aro amarillo (como el de la app) y un círculo que late en el piso. */
export function createPin() {
  const g = new Group();
  const ink = new MeshLambertMaterial({ color: colors.ink });
  const yellow = new MeshLambertMaterial({ color: colors.yellow });
  const head = new Mesh(new SphereGeometry(1, 28, 20), ink);
  head.position.y = 3.1;
  const band = new Mesh(new TorusGeometry(1.0, 0.17, 12, 36), yellow);
  band.rotation.x = Math.PI / 2;
  band.position.y = 3.1;
  const tip = new Mesh(new ConeGeometry(0.78, 2.15, 24), ink);
  tip.rotation.x = Math.PI;
  tip.position.y = 1.07;
  g.add(head, band, tip);
  g.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = true;
  });

  const pulse = new Mesh(
    new RingGeometry(1.5, 2.0, 48),
    new MeshBasicMaterial({ color: colors.yellow, transparent: true, opacity: 0.9, side: DoubleSide, depthWrite: false }),
  );
  pulse.rotation.x = -Math.PI / 2;
  pulse.position.y = 0.05;
  return { group: g, pulse };
}

/** Marca del punto de partida: disco blanco con centro negro, pegado al asfalto. */
export function createStart() {
  const g = new Group();
  const base = new Mesh(new CylinderGeometry(1.5, 1.5, 0.1, 40), new MeshLambertMaterial({ color: 0xffffff }));
  const dot = new Mesh(new CylinderGeometry(0.72, 0.72, 0.16, 32), new MeshLambertMaterial({ color: colors.ink }));
  base.position.y = 0.05;
  dot.position.y = 0.07;
  g.add(base, dot);
  return g;
}
