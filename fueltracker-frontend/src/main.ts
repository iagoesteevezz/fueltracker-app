import '@fontsource-variable/host-grotesk';
import '@fontsource/anton/latin-400.css';
import '@fontsource/anton/latin-ext-400.css';
import './styles/base.css';
import { INFO } from './info/routes';
import { EXPIRED, session, wake, WAKING } from './lib/api';
import { startGlass } from './lib/glass';
import { startSelects } from './lib/select';
import { toast } from './lib/ui';
import { startLanguage, tr } from './lib/i18n';

let unmount: (() => void) | null = null;
let turn = 0;
let current: 'info' | 'app' | 'landing' | null = null;
let back = '#/'; // pantalla desde la que se abrió la información
let landingScroll = 0;

/** Portada sin sesión, aplicación con ella, y las páginas informativas en los dos casos. Cada una se descarga solo si hace falta. */
async function start(): Promise<void> {
  const mine = ++turn;
  const previous = current;
  const path = location.hash;
  unmount?.();
  unmount = null;
  current = path in INFO ? 'info' : session.token ? 'app' : 'landing';
  // Al volver de la información, la portada sigue por donde se dejó.
  const top = current === 'landing' && previous === 'info' ? landingScroll : 0;
  const root = document.getElementById('root')!;
  const mountView = current === 'info'
    ? await import('./info/info').then((m) => () => m.mountInfo(root, path, back, previous !== null))
    : current === 'app' ? await import('./app/shell').then((m) => () => m.mountApp(root, leave))
    : await import('./landing/landing').then((m) => () => m.mountLanding(root, start));
  // Si mientras se descargaba ha empezado otro cambio, manda el último.
  if (mine !== turn) return;
  unmount = mountView();
  scrollTo({ top, behavior: 'instant' });
}

function leave(): void {
  session.close();
  history.replaceState(null, '', location.pathname);
  void start();
}

addEventListener(EXPIRED, () => {
  if (!session.token) return;
  leave();
  toast(tr('Your session has expired. Log in again', 'Tu sesión ha caducado. Vuelve a iniciar sesión'), 'error');
});

let warned = false;
addEventListener(WAKING, () => {
  if (warned) return;
  warned = true;
  toast(tr('The server is waking up. It can take a minute', 'El servidor se está despertando. Puede tardar un minuto'));
});

// Se registra antes que la de la aplicación: al salir de ella, su escucha ya no llega a actuar.
addEventListener('hashchange', (e) => {
  const entering = location.hash in INFO;
  if (!entering && current !== 'info') return; // anclas de la portada y rutas de la aplicación
  if (entering && current !== 'info') {
    back = new URL(e.oldURL).hash || '#/';
    if (current === 'landing') landingScroll = scrollY;
  }
  void start();
});

startLanguage();
wake();
startGlass();
startSelects();
void start();
