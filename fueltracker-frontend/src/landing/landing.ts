import '../styles/landing.css';
import { MODELS } from '../data/models';
import { otherLanguage, siteFooter } from '../lib/footer';
import { $, html, mount } from '../lib/html';
import { logo } from '../lib/logo';
import { icon } from '../lib/icons';
import { reveal } from '../lib/motion';
import { mountAuth } from './auth';
import { mountCalculator } from './calculator';
import { startFilm } from './film';
import { mountPrices } from './prices';
import { tr } from '../lib/i18n';


const lines = (a: string, b: string) => html`<span><i>${a}</i></span> <span><i>${b}</i></span>`;

export function mountLanding(root: HTMLElement, onSession: () => void): () => void {
  document.documentElement.dataset.theme = 'dark';
  mount(root, html`
    <header class="masthead">
      ${logo(import.meta.env.BASE_URL)}
      <nav aria-label="${tr('Home page', 'Portada')}">
        <a href="#calculadora">${tr('Calculate', 'Calcular')}</a>
        <a href="#panel">${tr('Dashboard', 'Panel')}</a>
        <a href="#precios">${tr('Prices', 'Precios')}</a>
      </nav>
      <div class="masthead__end">
        ${otherLanguage()}
        <button class="masthead__login" data-auth="login">${tr('Log in', 'Entrar')}</button>
      </div>
    </header>

    <main>
      <section class="hero" aria-labelledby="hero-title">
        <div class="hero__stage" aria-hidden="true">
          <picture>
            <source media="(max-aspect-ratio: 1/1)" srcset="${import.meta.env.BASE_URL}video/garaje-vertical.webp">
            <img src="${import.meta.env.BASE_URL}video/garaje.webp" alt="" fetchpriority="high" decoding="async">
          </picture>
          <video muted loop playsinline disablepictureinpicture preload="none" tabindex="-1"></video>
        </div>
        <h1 class="title" id="hero-title">${tr(lines('Every tank', 'counts'), lines('Cada depósito', 'cuenta'))}</h1>
      </section>
      <div class="hero__mark" aria-hidden="true"></div>

      <div class="dock">
        <button class="button button--primary" data-auth="register"><i>${icon('plus')}</i><span>${tr('Create account', 'Crear cuenta')}</span></button>
        <button class="button button--glass" id="motion" data-glass="4"></button>
      </div>

      <div class="sheet">
        <section class="try" id="calculadora" aria-labelledby="try-title"></section>

        <section class="glance" id="panel" aria-labelledby="glance-title">
          <h2 class="title" id="glance-title" data-reveal>${tr(html`One glance<br>and you know`, html`Un vistazo<br>y lo sabes`)}</h2>
          <img src="${import.meta.env.BASE_URL}video/m3-detalle.webp" width="760" height="950" alt="${tr('Black BMW M3 E30 with its headlights on', 'BMW M3 E30 negro con los faros encendidos')}" loading="lazy" decoding="async">
          <p class="glance__left">${tr('Spending', 'Gasto')}<span>${tr('every month', 'cada mes')}</span></p>
          <p class="glance__right">${tr('Consumption', 'Consumo')}<span>${tr('every refuel', 'cada repostaje')}</span></p>
        </section>

        <section class="prices" id="precios" aria-labelledby="prices-title"></section>

        <section class="closing" aria-labelledby="closing-title">
          <img src="${import.meta.env.BASE_URL}video/cierre.webp" width="1920" height="1080" alt="" loading="lazy" decoding="async">
          <h2 class="title" id="closing-title" data-reveal>${tr(html`Fill up<br>and log it`, html`Llena<br>y apunta`)}</h2>
          <button class="button button--primary button--large" data-auth="register"><i>${icon('plus')}</i><span>${tr('Create account', 'Crear cuenta')}</span></button>
          <p class="colophon">${tr('Adapted 3D models, CC BY 4.0:', 'Modelos 3D adaptados, CC BY 4.0:')} ${MODELS.map(([name, author, url], i) => html`${i > 0 && ', '}<a href="${url}" rel="noopener" target="_blank">${name}</a> ${tr('by', 'de')} ${author}`)}</p>
        </section>
      </div>
    </main>
    ${siteFooter()}`);

  const stopFilm = startFilm($('.hero__stage', root), $<HTMLButtonElement>('#motion', root));
  const auth = mountAuth(onSession);
  root.querySelectorAll<HTMLButtonElement>('[data-auth]').forEach((b) =>
    b.addEventListener('click', () => auth.open(b.dataset.auth as 'login' | 'register')));

  // «Cuenta», desde las páginas de ayuda o privacidad: primero hay que entrar.
  if (location.hash === '#/cuenta') auth.open('login');

  mountCalculator($('#calculadora', root));
  const stopPrices = mountPrices($('#precios', root));
  const stopReveal = reveal(root);

  // El botón fijo se retira al llegar al cierre, que ya trae el suyo, y no vuelve en el pie.
  const dock = $('.dock', root);
  const closing = new IntersectionObserver(([e]) => dock.classList.toggle('is-away', e.isIntersecting || e.boundingClientRect.top < 0), { rootMargin: '0px 0px -35% 0px' });
  closing.observe($('.closing', root));

  return () => { stopFilm(); auth.dispose(); stopPrices(); stopReveal(); closing.disconnect(); };
}
