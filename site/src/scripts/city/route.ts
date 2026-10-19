import { CurvePath, LineCurve3, QuadraticBezierCurve3, Vector3 } from 'three';

/** Une los puntos con tramos rectos y esquinas redondeadas (como un auto que dobla en la calle). */
export function roundedPath(points: Vector3[], radius: number, closed = false) {
  const path = new CurvePath<Vector3>();
  const n = points.length;
  const corner = (i: number) => {
    const prev = points[(i - 1 + n) % n];
    const cur = points[i];
    const next = points[(i + 1) % n];
    const toCur = cur.clone().sub(prev);
    const toNext = next.clone().sub(cur);
    const r = Math.min(radius, toCur.length() / 2, toNext.length() / 2);
    return { cur, a: cur.clone().sub(toCur.normalize().multiplyScalar(r)), b: cur.clone().add(toNext.normalize().multiplyScalar(r)) };
  };
  if (closed) {
    let cursor = corner(0).b;
    for (let i = 1; i <= n; i++) {
      const c = corner(i % n);
      path.add(new LineCurve3(cursor, c.a));
      path.add(new QuadraticBezierCurve3(c.a, c.cur, c.b));
      cursor = c.b;
    }
  } else {
    let cursor = points[0];
    for (let i = 1; i < n - 1; i++) {
      const c = corner(i);
      path.add(new LineCurve3(cursor, c.a));
      path.add(new QuadraticBezierCurve3(c.a, c.cur, c.b));
      cursor = c.b;
    }
    path.add(new LineCurve3(cursor, points[n - 1]));
  }
  return path;
}

const wrap = (u: number) => ((u % 1) + 1) % 1;

/** Posición y rumbo (en radianes alrededor de Y, con el frente del auto hacia +x) a lo largo del recorrido. */
export function poseAt(path: CurvePath<Vector3>, u: number, closed: boolean, out = { position: new Vector3(), yaw: 0 }) {
  const at = closed ? wrap(u) : Math.min(1, Math.max(0, u));
  path.getPointAt(at, out.position);
  const eps = 0.002;
  const ahead = path.getPointAt(closed ? wrap(at + eps) : Math.min(1, at + eps));
  const behind = path.getPointAt(closed ? wrap(at - eps) : Math.max(0, at - eps));
  const tx = ahead.x - behind.x;
  const tz = ahead.z - behind.z;
  if (Math.hypot(tx, tz) > 1e-6) out.yaw = Math.atan2(-tz, tx);
  return out;
}
