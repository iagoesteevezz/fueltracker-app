import '../styles/app.css';
import { $, html, mount } from '../lib/html';
import { logo } from '../lib/logo';
import { icon } from '../lib/icons';
import { siteFooter } from '../lib/footer';
import { applyTheme, saveTheme, watchTheme } from '../lib/theme';
import { errorText } from '../lib/ui';
import { mountAccount } from './account';
import { mountDashboard } from './dashboard';
import { mountGarage } from './garage';
import { store } from './store';
import { tr } from '../lib/i18n';

/** Lo que una pantalla puede pedirle a la barra: cerrar sesión, o repintar la inicial y el tema. */
export interface Context { leave: () => void; refresh: () => void }
type View = (root: HTMLElement, ctx: Context) => () => void;

const ROUTES: Record<string, { label: string; view: View }> = {
  '#/': { label: tr('Dashboard', 'Panel'), view: mountDashboard },
  '#/gasolineras': { label: tr('Stations', 'Gasolineras'), view: lazyStations },
  '#/garaje': { label: tr('Garage', 'Garaje'), view: mountGarage },
  '#/cuenta': { label: tr('Account', 'Cuenta'), view: mountAccount },
};
const TABS = ['#/', '#/gasolineras', '#/garaje'];

/** El mapa pesa: se descarga al abrir su pantalla. */
function lazyStations(root: HTMLElement): () => void {
  let closed = false;
  let stop: (() => void) | null = null;
  mount(root, html`<p class="loading">${tr('Loading…', 'Cargando…')}</p>`);
  import('./stations')
    .then((m) => { if (!closed) stop = m.mountStations(root); })
    .catch(() => { if (!closed) mount(root, html`<p class="loading">${tr('The map could not be opened. Reload the page.', 'No se ha podido abrir el mapa. Recarga la página.')}</p>`); });
  return () => { closed = true; stop?.(); };
}

export function mountApp(root: HTMLElement, onLogout: () => void): () => void {
  const doc = document.documentElement;
  const title = document.title;
  applyTheme();

  mount(root, html`
    <a class="skip" href="#view">${tr('Skip to content', 'Ir al contenido')}</a>
    <header class="topbar">
      <i class="topbar__glass" data-glass="5"></i>
      ${logo('#/')}
      <nav class="tabs" aria-label="${tr('Main', 'Principal')}">
        <i class="tabs__glass" data-glass="5"></i>
        ${TABS.map((path) => html`<a href="${path}">${ROUTES[path].label}</a>`)}
      </nav>
      <div class="topbar__end">
        <button class="icon-button" id="theme"></button>
        <a class="icon-button topbar__me" href="#/cuenta" aria-label="${tr('Account', 'Cuenta')}" title="${tr('Account', 'Cuenta')}">${icon('user')}</a>
        <button class="icon-button" id="logout" aria-label="${tr('Log out', 'Cerrar sesión')}" title="${tr('Log out', 'Cerrar sesión')}">${icon('exit')}</button>
      </div>
    </header>
    <main id="view" tabindex="-1"></main>
    <div class="app-foot" hidden>${siteFooter()}</div>`);

  const main = $('#view', root);
  const theme = $('#theme', root);
  const me = $('.topbar__me', root);
  const foot = $('.app-foot', root);
  let stop: (() => void) | null = null;
  let ready = false;
  let disposed = false;

  const drawTheme = () => {
    const dark = doc.dataset.theme !== 'light';
    const label = dark ? tr('Use light theme', 'Usar tema claro') : tr('Use dark theme', 'Usar tema oscuro');
    theme.setAttribute('aria-label', label);
    theme.title = label;
    mount(theme, icon(dark ? 'sun' : 'moon'));
  };

  const refresh = () => {
    drawTheme();
    if (store.user) mount(me, html`<b>${[...store.user.username][0]}</b>`);
  };
  const ctx: Context = { leave: onLogout, refresh };

  const route = () => {
    if (!ready) return;
    const path = location.hash in ROUTES ? location.hash : '#/';
    stop?.();
    root.querySelectorAll('.tabs a, .topbar__me').forEach((a) => {
      if (a.getAttribute('href') === path) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.title = `${ROUTES[path].label} · FuelTracker`;
    // Cada pantalla recibe un contenedor nuevo: sus escuchas mueren con él.
    const view = document.createElement('div');
    view.className = 'view';
    main.replaceChildren(view);
    scrollTo(0, 0);
    stop = ROUTES[path].view(view, ctx);
    foot.hidden = path === '#/gasolineras'; // el mapa llena la pantalla
  };

  const load = async () => {
    mount(main, html`<div class="view skeleton" role="status" aria-label="${tr('Loading your data', 'Cargando tus datos')}"><i></i><i></i><i></i></div>`);
    try {
      await store.load();
      if (disposed) return;
      ready = true;
      refresh();
      route();
    } catch (e) {
      if (disposed) return;
      mount(main, html`<div class="view empty"><h1>${tr('Something went wrong', 'Algo ha fallado')}</h1><p>${errorText(e)}.</p>
        <button class="button button--primary">${tr('Try again', 'Reintentar')}</button></div>`);
      $('button', main).addEventListener('click', () => void load());
    }
  };

  theme.addEventListener('click', () => {
    saveTheme(doc.dataset.theme === 'light' ? 'dark' : 'light');
    drawTheme();
  });
  $('#logout', root).addEventListener('click', onLogout);
  $('.skip', root).addEventListener('click', (e) => { e.preventDefault(); main.focus(); });
  addEventListener('hashchange', route);
  const stopTheme = watchTheme(() => { applyTheme(); drawTheme(); });
  drawTheme();
  void load();

  return () => {
    disposed = true;
    removeEventListener('hashchange', route);
    stopTheme();
    stop?.();
    store.clear();
    document.title = title;
    document.querySelectorAll('dialog').forEach((d) => d.remove());
  };
}
