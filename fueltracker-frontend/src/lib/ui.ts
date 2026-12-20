import { html, mount, $ } from './html';
import { tr } from './i18n';

let timer = 0;

export function toast(message: string, kind: 'ok' | 'error' = 'ok'): void {
  const el = $('#toast');
  el.textContent = message;
  el.dataset.kind = kind;
  el.classList.add('is-open');
  clearTimeout(timer);
  timer = window.setTimeout(() => el.classList.remove('is-open'), kind === 'error' ? 6000 : 3500);
}

export const errorText = (e: unknown): string => (e instanceof Error ? e.message : tr('Something went wrong. Try again', 'Algo ha fallado. Prueba otra vez'));

/** Bloquea el botón mientras dura la acción, sin cambiar su tamaño, y enseña el error si lo hay. */
export async function busy(button: HTMLButtonElement, work: () => Promise<void>, onError = (m: string) => toast(m, 'error')): Promise<void> {
  if (button.getAttribute('aria-busy') === 'true') return;
  button.setAttribute('aria-busy', 'true');
  try {
    await work();
  } catch (e) {
    onError(errorText(e));
  } finally {
    button.removeAttribute('aria-busy');
  }
}

export function confirmDialog(title: string, text: string, action: string): Promise<boolean> {
  const dialog = document.createElement('dialog');
  dialog.className = 'dialog';
  dialog.dataset.glass = '14';
  dialog.setAttribute('aria-labelledby', 'confirm-title');
  mount(dialog, html`
    <form method="dialog">
      <h2 id="confirm-title">${title}</h2>
      <p>${text}</p>
      <div class="dialog__actions">
        <button class="button button--quiet" value="no" autofocus>${tr('Cancel', 'Cancelar')}</button>
        <button class="button button--danger" value="yes">${action}</button>
      </div>
    </form>`);
  document.body.append(dialog);
  dialog.showModal();
  closeOnBackdrop(dialog);
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => { resolve(dialog.returnValue === 'yes'); dialog.remove(); }, { once: true });
  });
}

export function closeOnBackdrop(dialog: HTMLDialogElement): void {
  dialog.addEventListener('pointerdown', (e) => {
    const r = dialog.getBoundingClientRect();
    // El margen interior también cuenta como «dialog»: se mira la posición, no el elemento.
    if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
  });
}
