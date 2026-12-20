import '../styles/landing.css';
import { $, html, mount } from '../lib/html';
import { icon } from '../lib/icons';
import { reveal } from '../lib/motion';
import { mountAuth } from './auth';
import { mountCalculator } from './calculator';
import { startFilm } from './film';
import { mountPrices } from './prices';

// Coches del vídeo, todos CC BY 4.0. Detalle en CREDITS.md.
const MODELS = [
  ['BMW M4', 'SRT Performance', 'https://sketchfab.com/3d-models/bmw-m4-competition-m-package-5c0a2dafb1ad408d9fc9eeef9aee531b'],
  ['BMW M3 E30', 'Martin Trafas', 'https://sketchfab.com/3d-models/free-bmw-m3-e30-ac3c7013434e403e8faff87948caf422'],
  ['Porsche 911', 'n.brizitskaya', 'https://sketchfab.com/3d-models/porsche-911-with-interior-877b1bc1739f4a2bb65d62fd7ffd9f75'],
  ['Concept Sport Car', 'KTKR', 'https://sketchfab.com/3d-models/concept-sport-car-566075bdb499404b908895a5f4dc6aa0'],
  ['Car Concept', 'Eric Chadwick, DGG', 'https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept'],
];

const lines = (a: string, b: string) => html`<span><i>${a}</i></span> <span><i>${b}</i></span>`;

export function mountLanding(root: HTMLElement, onSession: () => void): () => void {
  document.documentElement.dataset.theme = 'dark';
  mount(root, html`
    <header class="masthead">
      <a class="logo" href="/" aria-label="FuelTracker, inicio">FuelTracker</a>
      <nav aria-label="Portada">
        <a href="#calculadora">Calcular</a>
        <a href="#panel">Panel</a>
        <a href="#precios">Precios</a>
      </nav>
      <button class="masthead__login" data-auth="login">Entrar</button>
    </header>

    <main>
      <section class="hero" aria-labelledby="hero-title">
        <div class="hero__stage" aria-hidden="true">
          <picture>
            <source media="(max-aspect-ratio: 1/1)" srcset="/video/garaje-vertical.webp">
            <img src="/video/garaje.webp" alt="" fetchpriority="high" decoding="async">
          </picture>
          <video muted loop playsinline disablepictureinpicture preload="none" tabindex="-1"></video>
        </div>
        <h1 class="title" id="hero-title">${lines('Cada depósito', 'cuenta')}</h1>
      </section>
      <div class="hero__mark" aria-hidden="true"></div>

      <div class="dock">
        <button class="button button--primary" data-auth="register"><i>${icon('plus')}</i><span>Crear cuenta</span></button>
        <button class="button button--glass" id="motion" data-glass="4"></button>
      </div>

      <div class="sheet">
        <section class="try" id="calculadora" aria-labelledby="try-title"></section>

        <section class="glance" id="panel" aria-labelledby="glance-title">
          <h2 class="title" id="glance-title" data-reveal>Un vistazo<br>y lo sabes</h2>
          <img src="/video/m3-detalle.webp" width="760" height="950" alt="BMW M3 E30 negro con los faros encendidos" loading="lazy" decoding="async">
          <p class="glance__left">Gasto<span>cada mes</span></p>
          <p class="glance__right">Consumo<span>cada repostaje</span></p>
        </section>

        <section class="prices" id="precios" aria-labelledby="prices-title"></section>

        <section class="closing" aria-labelledby="closing-title">
          <img src="/video/cierre.webp" width="1920" height="1080" alt="" loading="lazy" decoding="async">
          <h2 class="title" id="closing-title" data-reveal>Llena<br>y apunta</h2>
          <button class="button button--primary button--large" data-auth="register"><i>${icon('plus')}</i><span>Crear cuenta</span></button>
          <footer class="colophon">
            <p>Precios: Ministerio para la Transición Ecológica</p>
            <p>Modelos 3D adaptados, CC BY 4.0: ${MODELS.map(([name, author, url], i) => html`${i > 0 && ', '}<a href="${url}" rel="noopener" target="_blank">${name}</a> de ${author}`)}</p>
          </footer>
        </section>
      </div>
    </main>`);

  const stopFilm = startFilm($('.hero__stage', root), $<HTMLButtonElement>('#motion', root));
  const auth = mountAuth(onSession);
  root.querySelectorAll<HTMLButtonElement>('[data-auth]').forEach((b) =>
    b.addEventListener('click', () => auth.open(b.dataset.auth as 'login' | 'register')));

  mountCalculator($('#calculadora', root));
  const stopPrices = mountPrices($('#precios', root));
  const stopReveal = reveal(root);

  // El botón fijo se retira al llegar al cierre, que ya trae el suyo.
  const dock = $('.dock', root);
  const closing = new IntersectionObserver(([e]) => dock.classList.toggle('is-away', e.isIntersecting), { rootMargin: '0px 0px -35% 0px' });
  closing.observe($('.closing', root));

  return () => { stopFilm(); auth.dispose(); stopPrices(); stopReveal(); closing.disconnect(); };
}
