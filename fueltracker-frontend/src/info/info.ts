import '../styles/info.css';
import { otherLanguage, siteFooter } from '../lib/footer';
import { $, html, mount } from '../lib/html';
import { logo } from '../lib/logo';
import { PAGES as EN } from './pages.en';
import { PAGES as ES } from './pages.es';
import { INFO } from './routes';
import { tr } from '../lib/i18n';

/** Página informativa. `back` es la pantalla de la que se venía. */
export function mountInfo(root: HTMLElement, path: string, back: string, focus: boolean): () => void {
  const before = document.title;
  document.title = `${INFO[path]} · FuelTracker`;
  mount(root, html`
    <a class="skip" href="#info">${tr('Skip to content', 'Ir al contenido')}</a>
    <header class="info-bar">
      ${logo('#/')}
      <div class="info-bar__end">${otherLanguage()}<a class="button button--quiet" href="${back}">${tr('Back', 'Volver')}</a></div>
    </header>
    <div class="info">
      <nav class="info__nav" aria-label="${tr('Information', 'Información')}"><ul>${Object.entries(INFO).map(([href, label]) =>
        html`<li><a href="${href}" ${href === path && html`aria-current="page"`}>${label}</a></li>`)}</ul></nav>
      <main class="info__text" id="info" tabindex="-1">
        <h1 tabindex="-1">${INFO[path]}</h1>
        ${tr(EN, ES)[path]}
      </main>
    </div>
    ${siteFooter()}`);
  $('.skip', root).addEventListener('click', (e) => { e.preventDefault(); $('#info', root).focus(); });
  if (focus) $('h1', root).focus({ preventScroll: true });
  return () => { document.title = before; };
}
