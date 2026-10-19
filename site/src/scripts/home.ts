import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Hero, Story } from './city';

gsap.registerPlugin(ScrollTrigger);

// ---------- Escenas 3D (three.js) ----------
// Se bajan aparte: la página no espera por ellas. Si el navegador no tiene WebGL o algo falla, queda la imagen fija del HTML.
type City = typeof import('./city');
let cityModule: Promise<City> | undefined;
const loadCity = () => (cityModule ??= import('./city'));

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let hero: Hero | undefined;
let story: Story | undefined;
let storyProgress = reducedMotion ? 1 : 0;

const reveal = (canvas: HTMLCanvasElement) => canvas.classList.add('ready');
const fallBack = (canvas: HTMLCanvasElement) => canvas.parentElement?.classList.add('scene-failed');

function whenNear(el: Element, margin: string, run: () => void) {
  if (!('IntersectionObserver' in window)) return run();
  const watcher = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      watcher.disconnect();
      run();
    },
    { rootMargin: margin },
  );
  watcher.observe(el);
}

const heroCanvas = document.querySelector<HTMLCanvasElement>('.hero-art .stage');
if (heroCanvas) {
  loadCity()
    .then(({ mountHero }) => {
      hero = mountHero(heroCanvas, { reduced: reducedMotion });
      reveal(heroCanvas);
    })
    .catch(() => fallBack(heroCanvas));
}

// El recorrido se arma recién cuando la historia está por entrar en pantalla (cada escena es un contexto WebGL aparte)
const storyCanvas = document.querySelector<HTMLCanvasElement>('.route-card .stage');
if (storyCanvas) {
  whenNear(storyCanvas, '120% 0px', () =>
    loadCity()
      .then(({ mountStory }) => {
        story = mountStory(storyCanvas, { reduced: reducedMotion });
        story.setProgress(storyProgress);
        reveal(storyCanvas);
      })
      .catch(() => fallBack(storyCanvas)),
  );
}

const mm = gsap.matchMedia();

// Todas las animaciones viven acá: con "reducir movimiento" o sin JavaScript la página se ve completa y quieta.
mm.add('(prefers-reduced-motion: no-preference)', () => {
  // ---------- Portada ----------
  gsap.from('.hero h1 .word > span', { yPercent: 115, duration: 0.95, ease: 'power4.out', stagger: 0.09, delay: 0.1 });
  gsap.from('.hero .lead, .hero .stores, .scroll-hint', { y: 24, autoAlpha: 0, duration: 0.8, ease: 'power3.out', stagger: 0.12, delay: 0.55 });
  // Al salir la portada, la ciudad sube un poco y la cámara gira y se aleja
  ScrollTrigger.create({
    trigger: '.hero',
    start: 'top top',
    end: 'bottom top',
    scrub: true,
    onUpdate: (self) => hero?.setScroll(self.progress),
  });
  gsap.to('.hero-art', {
    yPercent: -6,
    ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
  });

  // ---------- Historia: la pantalla se queda fija y el auto recorre la ciudad con el scroll ----------
  if (document.querySelector('.route-card')) {
    const state = { p: 0 };
    const move = () => {
      storyProgress = state.p;
      story?.setProgress(state.p);
    };
    gsap.set('.step', { autoAlpha: 0, y: 24 });

    const steps = gsap.utils.toArray<HTMLElement>('.step');
    const timeline = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: '.story', start: 'top top+=68', end: '+=2400', pin: true, scrub: 0.6, anticipatePin: 1 },
    });
    timeline.to(state, { p: 1, duration: 3, onUpdate: move }, 0);
    steps.forEach((step, index) => {
      const at = index; // cada paso ocupa un tercio del recorrido
      timeline.to(step, { autoAlpha: 1, y: 0, duration: 0.25, ease: 'power2.out' }, at + 0.05);
      if (index < steps.length - 1) timeline.to(step, { autoAlpha: 0, y: -24, duration: 0.2, ease: 'power2.in' }, at + 0.78);
    });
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
