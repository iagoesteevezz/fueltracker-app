import { CAR_MODELS } from '../data/cars';
import { api, type CarRecord } from '../lib/api';
import { $, html, mount } from '../lib/html';
import { combobox } from '../lib/select';
import { busy, closeOnBackdrop, toast } from '../lib/ui';
import { carName, store } from './store';

/** Añade un coche o, si recibe uno, lo edita. */
export function openCarDialog(onSaved: (car: CarRecord) => void, car?: CarRecord): void {
  const dialog = document.createElement('dialog');
  dialog.className = 'dialog';
  dialog.dataset.glass = '14';
  dialog.setAttribute('aria-labelledby', 'car-title');
  const maxYear = new Date().getFullYear() + 1;
  const brands = Object.keys(CAR_MODELS);
  mount(dialog, html`
    <form novalidate>
      <h2 id="car-title">${car ? 'Editar coche' : 'Nuevo coche'}</h2>
      <label class="field"><span>Marca</span><input name="brand" maxlength="80" autocomplete="off" placeholder="Seat" value="${car?.brand}"></label>
      <label class="field"><span>Modelo</span><input name="model" maxlength="80" autocomplete="off" placeholder="Ibiza" value="${car?.model}"></label>
      <label class="field"><span>Año</span><input name="year" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="${maxYear - 6}" value="${car?.year}"></label>
      <p class="form-error" role="alert" hidden></p>
      <div class="dialog__actions">
        <button class="button button--quiet" type="button">Cancelar</button>
        <button class="button button--primary" type="submit">${car ? 'Guardar' : 'Añadir'}</button>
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

  combobox(input('brand'), () => brands);
  combobox(input('model'), () => {
    const typed = input('brand').value.trim().toLowerCase();
    return CAR_MODELS[brands.find((b) => b.toLowerCase() === typed) ?? ''] ?? [];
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
      const values = { brand, model, year: Number(year) };
      const saved = car ? await api.updateCar(car.id, values) : await api.addCar(values);
      if (car) store.cars = store.cars.map((c) => (c.id === saved.id ? saved : c));
      else store.cars.unshift(saved);
      dialog.close();
      toast(car ? 'Coche actualizado' : `${carName(saved)} ya está en tu garaje`);
      onSaved(saved);
    }, fail);
  });
  dialog.showModal();
  closeOnBackdrop(dialog);
}
