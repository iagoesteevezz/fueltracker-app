import '@fontsource-variable/host-grotesk';
import '@fontsource/anton/latin-400.css';
import '@fontsource/anton/latin-ext-400.css';
import './styles/base.css';
import { EXPIRED, session } from './lib/api';
import { startGlass } from './lib/glass';
import { toast } from './lib/ui';

let unmount: (() => void) | null = null;
let turn = 0;

/** Portada sin sesión, aplicación con ella. Cada una se descarga solo si hace falta. */
async function start(): Promise<void> {
  const mine = ++turn;
  unmount?.();
  unmount = null;
  scrollTo(0, 0);
  const root = document.getElementById('root')!;
  const mountView = session.token
    ? await import('./app/shell').then((m) => () => m.mountApp(root, leave))
    : await import('./landing/landing').then((m) => () => m.mountLanding(root, start));
  // Si mientras se descargaba ha empezado otro cambio, manda el último.
  if (mine === turn) unmount = mountView();
}

function leave(): void {
  session.close();
  history.replaceState(null, '', location.pathname);
  void start();
}

addEventListener(EXPIRED, () => {
  if (!session.token) return;
  leave();
  toast('Tu sesión ha caducado. Vuelve a iniciar sesión', 'error');
});

startGlass();
void start();
