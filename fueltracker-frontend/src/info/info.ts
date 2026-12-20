import '../styles/info.css';
import { siteFooter } from '../lib/footer';
import { $, html, mount } from '../lib/html';
import { PAGES } from './pages';
import { INFO } from './routes';

/** Página informativa. `back` es la pantalla de la que se venía. */
export function mountInfo(root: HTMLElement, path: string, back: string, focus: boolean): () => void {
  const before = document.title;
  document.title = `${INFO[path]} · FuelTracker`;
  mount(root, html`
    <a class="skip" href="#info">Ir al contenido</a>
    <header class="info-bar">
      <a class="logo" href="#/" aria-label="FuelTracker, inicio">FuelTracker</a>
      <a class="button button--quiet" href="${back}">Volver</a>
    </header>
    <div class="info">
      <nav class="info__nav" aria-label="Información"><ul>${Object.entries(INFO).map(([href, label]) =>
        html`<li><a href="${href}" ${href === path && html`aria-current="page"`}>${label}</a></li>`)}</ul></nav>
      <main class="info__text" id="info" tabindex="-1">
        <h1 tabindex="-1">${INFO[path]}</h1>
        ${PAGES[path]}
      </main>
    </div>
    ${siteFooter()}`);
  $('.skip', root).addEventListener('click', (e) => { e.preventDefault(); $('#info', root).focus(); });
  if (focus) $('h1', root).focus({ preventScroll: true });
  return () => { document.title = before; };
}
