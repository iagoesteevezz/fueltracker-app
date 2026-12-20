/** Inglés por defecto; español si se elige. El script de index.html hace lo mismo antes de pintar. */
export type Lang = 'en' | 'es';

const KEY = 'fuelTracker_lang';
export const lang: Lang = localStorage.getItem(KEY) === 'es' ? 'es' : 'en';

/** Cada texto va con sus dos versiones juntas: tr('Save', 'Guardar'). */
export const tr = <T>(en: T, es: T): T => (lang === 'es' ? es : en);

/** Vale para cualquier botón con data-lang. Se recarga la página: así cambia todo a la vez, también números y fechas. */
export function startLanguage(): void {
  document.title = tr('FuelTracker: track what your car really costs', 'FuelTracker: controla lo que gasta tu coche');
  document.addEventListener('click', (e) => {
    const next = (e.target as Element).closest<HTMLElement>('[data-lang]')?.dataset.lang;
    if (!next || next === lang) return;
    localStorage.setItem(KEY, next);
    location.reload();
  });
}
