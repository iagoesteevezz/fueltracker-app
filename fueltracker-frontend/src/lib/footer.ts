import '../styles/footer.css';
import { html, type SafeHtml } from './html';

export const AUTHOR = { name: 'Iago Estévez', url: 'https://github.com/iagoesteevezz', email: 'iagoesteevezz@gmail.com' };
export const REPO = 'https://github.com/iagoesteevezz/fueltracker-app';

const GROUPS: [string, [string, string][]][] = [
  ['FuelTracker', [['#/que-es', 'Qué es'], ['#/autor', 'Quién lo ha hecho'], ['#/creditos', 'Créditos']]],
  ['Ayuda', [['#/ayuda', 'Preguntas frecuentes'], ['#/contacto', 'Contacto'], [AUTHOR.url, 'GitHub']]],
  ['Legal', [['#/privacidad', 'Privacidad'], ['#/cookies', 'Cookies'], ['#/terminos', 'Términos']]],
];

/** Pie común a la portada, la aplicación y las páginas informativas. */
export const siteFooter = (): SafeHtml => html`
  <footer class="footer">
    <div class="footer__main">
      <p class="footer__brand">Cada depósito cuenta</p>
      <nav class="footer__links" aria-label="Pie de página">${GROUPS.map(([title, links]) => html`
        <div><h2>${title}</h2><ul>${links.map(([href, text]) => html`<li><a href="${href}" ${href.startsWith('http') && html`target="_blank" rel="noopener"`}>${text}</a></li>`)}</ul></div>`)}
      </nav>
    </div>
    <div class="footer__base">
      <p>© 2026 <a href="#/autor">${AUTHOR.name}</a></p>
      <p>Precios: Ministerio para la Transición Ecológica</p>
    </div>
  </footer>`;
