// Tema elegido: oscuro, claro o el del sistema. El script de index.html hace lo mismo antes de pintar.
export type Theme = 'dark' | 'light' | 'system';

const KEY = 'fuelTracker_theme';
const light = matchMedia('(prefers-color-scheme: light)');

export const savedTheme = (): Theme => {
  const t = localStorage.getItem(KEY);
  return t === 'light' || t === 'system' ? t : 'dark';
};

export function applyTheme(): void {
  const t = savedTheme();
  document.documentElement.dataset.theme = t === 'system' ? (light.matches ? 'light' : 'dark') : t;
}

export function saveTheme(t: Theme): void {
  localStorage.setItem(KEY, t);
  applyTheme();
}

/** Avisa cuando el sistema cambia de tema. */
export function watchTheme(onChange: () => void): () => void {
  light.addEventListener('change', onChange);
  return () => light.removeEventListener('change', onChange);
}
