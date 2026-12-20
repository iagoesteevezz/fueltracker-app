import { api, type CarRecord } from '../lib/api';
import { $, html, mount } from '../lib/html';
import { busy, closeOnBackdrop, toast } from '../lib/ui';
import { CAR_MODELS } from '../data/cars';
import { carName, store } from './store';

export function openCarDialog(onAdded: (car: CarRecord) => void): void {
  const dialog = document.createElement('dialog');
  dialog.className = 'dialog';
  dialog.dataset.glass = '14';
  dialog.setAttribute('aria-labelledby', 'car-title');
  const maxYear = new Date().getFullYear() + 1;
  const brands = Object.keys(CAR_MODELS);
  mount(dialog, html`
    <form novalidate>
      <h2 id="car-title">Nuevo coche</h2>
      <label class="field"><span>Marca</span><input name="brand" list="brands" maxlength="80" autocomplete="off" placeholder="Seat"></label>
      <label class="field"><span>Modelo</span><input name="model" list="models" maxlength="80" autocomplete="off" placeholder="Ibiza"></label>
      <label class="field"><span>Año</span><input name="year" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="${maxYear - 6}"></label>
      <datalist id="brands">${brands.map((b) => html`<option value="${b}"></option>`)}</datalist>
      <datalist id="models"></datalist>
      <p class="form-error" role="alert" hidden></p>
      <div class="dialog__actions">
        <button class="button button--quiet" type="button">Cancelar</button>
        <button class="button button--primary" type="submit">Añadir</button>
      </div>
    </form>`);
  document.body.append(dialog);

  const form = $<HTMLFormElement>('form', dialog);
  const error = $('.form-error', dialog);
  const input = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
  const fail = (message: string, field?: string) => {
    error.textContent = message;
    error.hidden = false;
    if (field) input(field).focus();
  };

  input('brand').addEventListener('input', () => {
    const typed = input('brand').value.trim().toLowerCase();
    const brand = brands.find((b) => b.toLowerCase() === typed);
    mount($('#models', dialog), html`${brand && CAR_MODELS[brand].map((m) => html`<option value="${m}"></option>`)}`);
  });
  $('.button--quiet', form).addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove());
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    error.hidden = true;
    const [brand, model, year] = ['brand', 'model', 'year'].map((n) => input(n).value.trim());
    if (!brand) { fail('Escribe la marca', 'brand'); return; }
    if (!model) { fail('Escribe el modelo', 'model'); return; }
    if (!/^\d{4}$/.test(year) || Number(year) < 1900 || Number(year) > maxYear) {
      fail(`El año tiene que estar entre 1900 y ${maxYear}`, 'year');
      return;
    }
    void busy($<HTMLButtonElement>('[type=submit]', form), async () => {
      const car = await api.addCar({ brand, model, year: Number(year) });
      store.cars.unshift(car);
      dialog.close();
      toast(`${carName(car)} ya está en tu garaje`);
      onAdded(car);
    }, fail);
  });
  dialog.showModal();
  closeOnBackdrop(dialog);
}
