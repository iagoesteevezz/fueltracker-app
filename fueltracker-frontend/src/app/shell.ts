import '../styles/app.css';
import { $, html, mount } from '../lib/html';
import { icon } from '../lib/icons';
import { errorText } from '../lib/ui';
import { mountDashboard } from './dashboard';
import { mountGarage } from './garage';
import { store } from './store';

type View = (root: HTMLElement) => () => void;

const ROUTES: Record<string, { label: string; view: View }> = {
  '#/': { label: 'Panel', view: mountDashboard },
  '#/gasolineras': { label: 'Gasolineras', view: lazyStations },
  '#/garaje': { label: 'Garaje', view: mountGarage },
};

/** El mapa pesa: se descarga al abrir su pantalla. */
function lazyStations(root: HTMLElement): () => void {
  let closed = false;
  let stop: (() => void) | null = null;
  mount(root, html`<p class="loading">Cargando…</p>`);
  import('./stations')
    .then((m) => { if (!closed) stop = m.mountStations(root); })
    .catch(() => { if (!closed) mount(root, html`<p class="loading">No se ha podido abrir el mapa. Recarga la página.</p>`); });
  return () => { closed = true; stop?.(); };
}

export function mountApp(root: HTMLElement, onLogout: () => void): () => void {
  const doc = document.documentElement;
  doc.dataset.theme = localStorage.getItem('fuelTracker_theme') ?? 'dark';

  mount(root, html`
    <a class="skip" href="#view">Ir al contenido</a>
    <header class="topbar">
      <i class="topbar__glass" data-glass="5"></i>
      <a class="logo" href="#/">FuelTracker</a>
      <nav class="tabs" aria-label="Principal">
        <i class="tabs__glass" data-glass="5"></i>
        ${Object.entries(ROUTES).map(([path, r]) => html`<a href="${path}">${r.label}</a>`)}
      </nav>
      <div class="topbar__end">
        <button class="icon-button" id="theme"></button>
        <button class="icon-button" id="logout" aria-label="Cerrar sesión" title="Cerrar sesión">${icon('exit')}</button>
      </div>
    </header>
    <main id="view" tabindex="-1"></main>`);

  const main = $('#view', root);
  const theme = $('#theme', root);
  let stop: (() => void) | null = null;
  let ready = false;
  let disposed = false;

  const drawTheme = () => {
    const dark = doc.dataset.theme !== 'light';
    const label = dark ? 'Usar tema claro' : 'Usar tema oscuro';
    theme.setAttribute('aria-label', label);
    theme.title = label;
    mount(theme, icon(dark ? 'sun' : 'moon'));
  };

  const route = () => {
    if (!ready) return;
    const path = location.hash in ROUTES ? location.hash : '#/';
    stop?.();
    root.querySelectorAll('.tabs a').forEach((a) => {
      if (a.getAttribute('href') === path) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.title = `${ROUTES[path].label} · FuelTracker`;
    // Cada pantalla recibe un contenedor nuevo: sus escuchas mueren con él.
    const view = document.createElement('div');
    view.className = 'view';
    main.replaceChildren(view);
    scrollTo(0, 0);
    stop = ROUTES[path].view(view);
  };

  const load = async () => {
    mount(main, html`<div class="view skeleton" role="status" aria-label="Cargando tus datos"><i></i><i></i><i></i></div>`);
    try {
      await store.load();
      if (disposed) return;
      ready = true;
      route();
    } catch (e) {
      if (disposed) return;
      mount(main, html`<div class="view empty"><h1>Algo ha fallado</h1><p>${errorText(e)}.</p>
        <button class="button button--primary">Reintentar</button></div>`);
      $('button', main).addEventListener('click', () => void load());
    }
  };

  theme.addEventListener('click', () => {
    doc.dataset.theme = doc.dataset.theme === 'light' ? 'dark' : 'light';
    localStorage.setItem('fuelTracker_theme', doc.dataset.theme);
    drawTheme();
  });
  $('#logout', root).addEventListener('click', onLogout);
  $('.skip', root).addEventListener('click', (e) => { e.preventDefault(); main.focus(); });
  addEventListener('hashchange', route);
  drawTheme();
  void load();

  return () => {
    disposed = true;
    removeEventListener('hashchange', route);
    stop?.();
    store.clear();
    document.title = 'FuelTracker: controla lo que gasta tu coche';
    document.querySelectorAll('dialog').forEach((d) => d.remove());
  };
}
