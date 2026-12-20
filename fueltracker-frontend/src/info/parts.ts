import { AUTHOR, REPO } from '../lib/footer';
import { html, type SafeHtml } from '../lib/html';

// Piezas comunes a las páginas informativas en los dos idiomas.
export const out = (url: string, text: string) => html`<a href="${url}" target="_blank" rel="noopener">${text}</a>`;
export const ask = (question: string, answer: SafeHtml) => html`<details><summary>${question}</summary><div>${answer}</div></details>`;
export const ISSUES = `${REPO}/issues`;
export const mail = html`<a href="mailto:${AUTHOR.email}">${AUTHOR.email}</a>`;
