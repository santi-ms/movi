import {
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  WebGLRenderer,
} from 'three';
import { radialShadowTexture } from './world';

export type Stage = {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  /** Distancia a la que hay que poner la cámara para que entre una esfera de ese radio, según la forma del lienzo. */
  fitDistance: (radius: number) => number;
  /** Se llama cuando cambia el tamaño del lienzo. */
  onResize: (fn: () => void) => void;
  /** Se llama en cada cuadro mientras la escena se ve en pantalla. */
  onFrame: (fn: (dt: number, time: number) => void) => void;
  /** Dibuja un cuadro ahora (para las escenas quietas). */
  render: () => void;
  start: () => void;
  stop: () => void;
  dispose: () => void;
};

/** Cuando es verdadero (solo en desarrollo, con ?still) el lienzo conserva lo dibujado para poder guardarlo como imagen. */
export const stillMode = () => import.meta.env.DEV && new URLSearchParams(location.search).has('still');

export function createStage(canvas: HTMLCanvasElement, { fov = 24, animated = true }: { fov?: number; animated?: boolean } = {}): Stage {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: stillMode() });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const camera = new PerspectiveCamera(fov, 1, 5, 700);

  const hemi = new HemisphereLight(0xfff6dc, 0xb7a57a, 1.25);
  const sun = new DirectionalLight(0xfff0cc, 2.7);
  sun.position.set(-34, 58, 30);
  sun.castShadow = true;
  const small = matchMedia('(max-width: 700px)').matches;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 10, far: 170 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(hemi, sun, sun.target);

  // Sombra redonda debajo de la baldosa: la hace flotar
  const blobTexture = radialShadowTexture();
  const blob = new Mesh(new PlaneGeometry(70, 70), new MeshBasicMaterial({ map: blobTexture, transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = -3.2;
  scene.add(blob);

  const resizers: Array<() => void> = [];
  const frames: Array<(dt: number, time: number) => void> = [];
  const box = canvas.parentElement ?? canvas;

  const render = () => renderer.render(scene, camera);
  const resize = () => {
    const w = Math.max(1, box.clientWidth);
    const h = Math.max(1, box.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 600 ? 1.75 : 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    resizers.forEach((fn) => fn());
    if (!raf) render();
  };

  let raf = 0;
  let last = 0;
  let inView = true;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    frames.forEach((fn) => fn(dt, now / 1000));
    render();
  };
  const start = () => {
    if (!animated || raf || !inView || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };

  // Solo se dibuja mientras se ve: fuera de pantalla o en otra pestaña no gasta batería
  const watcher = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) start();
    else stop();
  });
  watcher.observe(canvas);
  const onVisibility = () => (document.hidden ? stop() : start());
  document.addEventListener('visibilitychange', onVisibility);
  const observer = new ResizeObserver(resize);
  observer.observe(box);
  resize();

  return {
    renderer,
    scene,
    camera,
    fitDistance: (radius) => {
      const half = (camera.fov * Math.PI) / 360;
      const halfWide = Math.atan(Math.tan(half) * camera.aspect);
      return radius / Math.sin(Math.min(half, halfWide));
    },
    onResize: (fn) => resizers.push(fn),
    onFrame: (fn) => frames.push(fn),
    render,
    start,
    stop,
    dispose: () => {
      stop();
      watcher.disconnect();
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      blobTexture.dispose();
      renderer.dispose();
    },
  };
}
