import '../styles/footer.css';
import { html, type SafeHtml } from './html';
import { lang, tr } from './i18n';

export const AUTHOR = { name: 'Iago Estévez', url: 'https://github.com/iagoesteevezz', email: 'iagoesteevezz@gmail.com' };
export const REPO = 'https://github.com/iagoesteevezz/fueltracker-app';

const GROUPS: [string, [string, string][]][] = [
  ['FuelTracker', [['#/que-es', tr('What it is', 'Qué es')], ['#/autor', tr('Who made it', 'Quién lo ha hecho')], ['#/creditos', tr('Credits', 'Créditos')]]],
  [tr('Help', 'Ayuda'), [['#/ayuda', tr('FAQ', 'Preguntas frecuentes')], ['#/contacto', tr('Contact', 'Contacto')], [AUTHOR.url, 'GitHub']]],
  ['Legal', [['#/privacidad', tr('Privacy', 'Privacidad')], ['#/cookies', 'Cookies'], ['#/terminos', tr('Terms', 'Términos')]]],
];

/** Los dos idiomas, cada uno con su nombre. */
export const languages = (look = 'languages'): SafeHtml => html`<div class="${look}" role="group" aria-label="${tr('Language', 'Idioma')}">
  <button type="button" data-lang="en" lang="en" aria-pressed="${String(lang === 'en')}">English</button>
  <button type="button" data-lang="es" lang="es" aria-pressed="${String(lang === 'es')}">Español</button></div>`;

/** Para las cabeceras: un botón con el otro idioma. */
export const otherLanguage = (): SafeHtml => html`<button class="lang-toggle" type="button" data-lang="${tr('es', 'en')}" lang="${tr('es', 'en')}"
  aria-label="${tr('ES, cambiar a español', 'EN, switch to English')}">${tr('ES', 'EN')}</button>`;

/** Pie común a la portada, la aplicación y las páginas informativas. */
export const siteFooter = (): SafeHtml => html`
  <footer class="footer">
    <div class="footer__main">
      <p class="footer__brand">${tr('Every tank counts', 'Cada depósito cuenta')}</p>
      <nav class="footer__links" aria-label="${tr('Footer', 'Pie de página')}">${GROUPS.map(([title, links]) => html`
        <div><h2>${title}</h2><ul>${links.map(([href, text]) => html`<li><a href="${href}" ${href.startsWith('http') && html`target="_blank" rel="noopener"`}>${text}</a></li>`)}</ul></div>`)}
      </nav>
    </div>
    <div class="footer__base">
      <p>© 2026 <a href="#/autor">${AUTHOR.name}</a></p>
      <p>${tr('Prices: Spanish Ministry for the Ecological Transition', 'Precios: Ministerio para la Transición Ecológica')}</p>
      ${languages()}
    </div>
  </footer>`;
