import { consumption, euros, parseDecimal } from '../lib/format';
import { $, html, mount } from '../lib/html';
import { tr } from '../lib/i18n';

/** Una frase con tres huecos: se edita y el resultado cambia debajo. */
export function mountCalculator(root: HTMLElement): void {
  const gap = (name: string, label: string, value: string) =>
    html`<input name="${name}" aria-label="${label}" inputmode="decimal" autocomplete="off" maxlength="6" value="${value}">`;
  mount(root, html`
    <h2 class="title" id="try-title" data-reveal>${tr(html`Your last<br>tank`, html`Tu último<br>depósito`)}</h2>
    <form data-reveal>
      <p class="try__line"><label>${gap('km', tr('Kilometres driven', 'Kilómetros recorridos'), '620')} km</label> ${tr('on', 'con')} <label>${gap('liters', tr('Litres', 'Litros'), tr('38.5', '38,5'))} ${tr('litres', 'litros')}</label> ${tr('at', 'a')} <label>${tr('€', '')}${gap('price', tr('Price per litre in euros', 'Precio por litro en euros'), tr('1.479', '1,479'))}${tr('', ' €')}</label></p>
      <div class="try__result"><output></output><p></p></div>
    </form>`);

  const form = $<HTMLFormElement>('form', root);
  const fields = [...form.querySelectorAll('input')];
  const result = $('output', root);
  const detail = $('.try__result p', root);
  const update = () => {
    fields.forEach((f) => f.style.setProperty('--chars', String(Math.max(f.value.length, 2))));
    const [km, liters, price] = fields.map((f) => parseDecimal(f.value));
    const ready = km && liters && price;
    result.textContent = ready ? euros((liters * price / km) * 100) : '–';
    result.style.setProperty('--chars', String(result.textContent!.length));
    detail.textContent = ready ? tr(`per 100 km, using ${consumption((liters / km) * 100)} litres`, `cada 100 km, con ${consumption((liters / km) * 100)} litros`) : tr('Fill in all three', 'Rellena los tres datos');
  };
  form.addEventListener('input', update);
  form.addEventListener('submit', (e) => e.preventDefault());
  update();
}
