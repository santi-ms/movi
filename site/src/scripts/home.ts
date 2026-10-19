import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const mm = gsap.matchMedia();

// Todas las animaciones viven acá: con "reducir movimiento" o sin JavaScript la página se ve completa y quieta.
mm.add('(prefers-reduced-motion: no-preference)', () => {
  // ---------- Portada ----------
  gsap.from('.hero h1 .word > span', { yPercent: 115, duration: 0.95, ease: 'power4.out', stagger: 0.09, delay: 0.1 });
  gsap.from('.hero .lead, .hero .stores, .scroll-hint', { y: 24, autoAlpha: 0, duration: 0.8, ease: 'power3.out', stagger: 0.12, delay: 0.55 });
  gsap.from('.hero-art', { y: 60, rotate: 2.5, autoAlpha: 0, duration: 1.1, ease: 'power3.out', delay: 0.2 });
  gsap.to('.hero-art', {
    yPercent: -8,
    scale: 0.94,
    ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
  });

  // ---------- Escena por capas (design/layers): entra por partes, la persona saluda y al deslizar se separan en profundidad ----------
  const scene = document.querySelector<HTMLElement>('.scene');
  if (scene) {
    const layer = (name: string) => scene.querySelector<HTMLElement>(`[data-layer="${name}"]`);
    const woman = scene.querySelector<HTMLElement>('.woman-group');
    const car = scene.querySelector<HTMLElement>('.car-group');
    const arm = layer('waving-arm');
    const tree = layer('tree');
    const lamp = layer('lamp');

    gsap
      .timeline({ delay: 0.25, defaults: { ease: 'power3.out' } })
      .from(layer('road'), { autoAlpha: 0, duration: 0.5 }, 0)
      .from(layer('buildings'), { yPercent: 14, autoAlpha: 0, duration: 0.8 }, 0.1)
      .from(tree, { yPercent: 12, autoAlpha: 0, duration: 0.8 }, 0.2)
      .from(lamp, { yPercent: 10, autoAlpha: 0, duration: 0.7 }, 0.3)
      .from(woman, { xPercent: -18, autoAlpha: 0, duration: 0.9 }, 0.5)
      .from(car, { xPercent: 70, duration: 1.5 }, 0.7)
      .from(layer('shadows'), { autoAlpha: 0, duration: 0.6 }, 1.4)
      .to(car, { rotation: -0.8, duration: 0.18, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 2.15);

    // La mano saluda cuando llega el auto y repite cada tanto; el árbol y el farol se mecen apenas.
    if (arm) gsap.timeline({ delay: 2.3, repeat: -1, repeatDelay: 3.2 }).to(arm, { rotation: 16, duration: 0.28, ease: 'sine.inOut', yoyo: true, repeat: 5 });
    if (tree) gsap.to(tree, { rotation: 1.4, duration: 3.2, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    if (lamp) gsap.to(lamp, { rotation: -0.8, duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1 });

    // Al deslizar, cada capa se mueve a distinta velocidad (lo de adelante, más): da profundidad.
    const depth: [Element | null, number][] = [
      [layer('buildings'), -30],
      [tree, -60],
      [lamp, -60],
      [layer('shadows'), -20],
      [woman, -35],
      [car, -80],
    ];
    depth.forEach(([target, y]) => {
      if (!target) return;
      gsap.to(target, { y, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    });
  }

  // ---------- Historia: la pantalla se queda fija y la ruta se dibuja con el scroll ----------
  const route = document.querySelector<SVGPathElement>('#route');
  const car = document.querySelector<SVGGElement>('#car');
  const pin = document.querySelector<SVGGElement>('#pin');
  if (route && car && pin) {
    const length = route.getTotalLength();
    const state = { p: 0 };
    const place = () => {
      const here = route.getPointAtLength(length * state.p);
      const ahead = route.getPointAtLength(Math.min(length, length * state.p + 2));
      const heading = (Math.atan2(ahead.x - here.x, -(ahead.y - here.y)) * 180) / Math.PI;
      car.setAttribute('transform', `translate(${here.x} ${here.y}) rotate(${state.p >= 0.999 ? 90 : heading})`);
      route.style.strokeDashoffset = String(length * (1 - state.p));
    };
    gsap.set(route, { strokeDasharray: length, strokeDashoffset: length });
    gsap.set(pin, { scale: 0.4, autoAlpha: 0, transformOrigin: '50% 50%' });
    gsap.set('.step', { autoAlpha: 0, y: 24 });
    place();

    const steps = gsap.utils.toArray<HTMLElement>('.step');
    const timeline = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: '.story', start: 'top top+=68', end: '+=2400', pin: true, scrub: 0.6, anticipatePin: 1 },
    });
    timeline.to(state, { p: 1, duration: 3, onUpdate: place }, 0);
    steps.forEach((step, index) => {
      const at = index; // cada paso ocupa un tercio del recorrido
      timeline.to(step, { autoAlpha: 1, y: 0, duration: 0.25, ease: 'power2.out' }, at + 0.05);
      if (index < steps.length - 1) timeline.to(step, { autoAlpha: 0, y: -24, duration: 0.2, ease: 'power2.in' }, at + 0.78);
    });
    timeline.to(pin, { scale: 1, autoAlpha: 1, duration: 0.3, ease: 'back.out(2)' }, 2.7);
  }

  // ---------- El fondo cambia con cada sección ----------
  // Va después de la historia fija: ScrollTrigger calcula las posiciones en el orden en que se crean y la historia
  // agrega espacio a la página.
  document.querySelectorAll<HTMLElement>('[data-theme-section]').forEach((section) => {
    ScrollTrigger.create({
      trigger: section,
      start: 'top 55%',
      end: 'bottom 55%',
      onToggle: (self) => {
        if (self.isActive) document.body.dataset.theme = section.dataset.themeSection ?? 'yellow';
      },
    });
  });

  // ---------- Conductores ----------
  gsap.from('.drivers .kicker, .drivers h2, .drivers .lead', {
    y: 32,
    autoAlpha: 0,
    duration: 0.8,
    stagger: 0.1,
    ease: 'power3.out',
    scrollTrigger: { trigger: '.drivers', start: 'top 70%' },
  });
  gsap.from('.drivers .card', {
    y: 44,
    autoAlpha: 0,
    duration: 0.8,
    stagger: 0.14,
    ease: 'power3.out',
    scrollTrigger: { trigger: '.drivers .cards', start: 'top 85%' },
  });
  const amount = document.querySelector<HTMLElement>('#amount');
  if (amount) {
    const counter = { v: 0 };
    amount.textContent = '$0';
    gsap.to(counter, {
      v: 4650,
      duration: 1.8,
      ease: 'power2.out',
      scrollTrigger: { trigger: '.sample', start: 'top 88%' },
      onUpdate: () => {
        amount.textContent = `$${Math.round(counter.v).toLocaleString('es-AR')}`;
      },
    });
  }

  // ---------- Seguridad ----------
  gsap.from('.pin span', {
    rotationX: -90,
    autoAlpha: 0,
    transformOrigin: '50% 100%',
    stagger: 0.18,
    duration: 0.7,
    ease: 'back.out(1.6)',
    scrollTrigger: { trigger: '.pin', start: 'top 88%' },
  });
  gsap.from('#seguridad .kicker, #seguridad h2, #seguridad .lead, .checks li', {
    x: -24,
    autoAlpha: 0,
    duration: 0.7,
    stagger: 0.1,
    ease: 'power3.out',
    scrollTrigger: { trigger: '#seguridad', start: 'top 70%' },
  });

  // ---------- Cierre ----------
  gsap.from('.cta h2, .cta .lead, .cta .stores', {
    y: 36,
    autoAlpha: 0,
    duration: 0.8,
    stagger: 0.14,
    ease: 'power3.out',
    scrollTrigger: { trigger: '.cta', start: 'top 75%' },
  });
});
