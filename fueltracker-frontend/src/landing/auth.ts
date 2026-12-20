import { api, session } from '../lib/api';
import { $, html, mount } from '../lib/html';
import { icon } from '../lib/icons';
import { busy, closeOnBackdrop, toast } from '../lib/ui';

type Mode = 'login' | 'register' | 'forgot' | 'reset';

const TEXT = {
  login: { title: 'Hola de nuevo', submit: 'Entrar', other: 'Crear cuenta', to: 'register' },
  register: { title: 'Crear cuenta', submit: 'Crear cuenta', other: 'Ya tengo cuenta', to: 'login' },
  forgot: { title: 'Recuperar contraseña', submit: 'Enviar enlace', other: 'Volver a entrar', to: 'login' },
  reset: { title: 'Contraseña nueva', submit: 'Guardar', other: 'Pedir otro enlace', to: 'forgot' },
} as const;

export function mountAuth(onSession: () => void) {
  const dialog = document.createElement('dialog');
  dialog.className = 'auth';
  dialog.dataset.glass = '12';
  dialog.setAttribute('aria-labelledby', 'auth-title');
  document.body.append(dialog);
  closeOnBackdrop(dialog);

  let token = ''; // el del enlace del correo

  const draw = (mode: Mode, email = '') => {
    const t = TEXT[mode];
    const isNew = mode === 'register' || mode === 'reset';
    mount(dialog, html`
      <form novalidate>
        <button class="icon-button auth__close" type="button" aria-label="Cerrar">${icon('close')}</button>
        <h2 id="auth-title">${t.title}</h2>
        ${mode === 'register' && html`<label class="field"><span>Nombre</span>
          <input name="username" autocomplete="nickname" required minlength="2" maxlength="50"></label>`}
        ${mode !== 'reset' && html`<label class="field"><span>Email</span>
          <input name="email" type="email" autocomplete="email" required maxlength="100" value="${email}"></label>`}
        ${mode !== 'forgot' && html`<label class="field"><span>Contraseña</span>
          <input name="password" type="password" required autocomplete="${isNew ? 'new-password' : 'current-password'}"
            ${isNew && html`minlength="8" aria-describedby="password-hint"`}>
          ${isNew && html`<small id="password-hint">Mínimo 8 caracteres</small>`}</label>`}
        <p class="form-error" role="alert" hidden></p>
        <button class="button button--primary button--large" type="submit"><i>${icon('right')}</i><span>${t.submit}</span></button>
        <p class="auth__swap"><button type="button" class="link" data-to="${t.to}">${t.other}</button>
          ${mode === 'login' && html`<button type="button" class="link" data-to="forgot">He olvidado la contraseña</button>`}</p>
      </form>`);

    const form = $<HTMLFormElement>('form', dialog);
    const error = $('.form-error', dialog);
    const fail = (message: string) => { error.textContent = message; error.hidden = false; };
    $('.auth__close', dialog).addEventListener('click', () => dialog.close());
    dialog.querySelectorAll<HTMLElement>('[data-to]').forEach((b) => b.addEventListener('click', () => {
      draw(b.dataset.to as Mode, (new FormData(form).get('email') as string | null) ?? '');
      $<HTMLInputElement>('input', dialog).focus();
    }));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      error.hidden = true;
      const v = Object.fromEntries(new FormData(form)) as Record<string, string>;
      const bad = [...form.querySelectorAll('input')].find((i) => !i.checkValidity());
      if (bad) { fail(explain(bad)); bad.focus(); return; }
      void busy($<HTMLButtonElement>('[type=submit]', form), async () => {
        if (mode === 'forgot') {
          await api.forgot(v.email);
          sent(v.email);
          return;
        }
        const s = mode === 'register' ? await api.register({ username: v.username, email: v.email, password: v.password })
          : mode === 'reset' ? await api.reset(token, v.password)
          : await api.login({ email: v.email, password: v.password });
        session.open(s.token);
        dialog.close();
        onSession();
        if (mode === 'reset') toast('Contraseña cambiada');
      }, fail);
    });
  };

  const sent = (email: string) => {
    mount(dialog, html`
      <form method="dialog">
        <button class="icon-button auth__close" aria-label="Cerrar">${icon('close')}</button>
        <h2 id="auth-title" tabindex="-1">Mira tu correo</h2>
        <p>Si hay una cuenta con ${email}, te llegará un enlace para cambiar la contraseña. Caduca en 30 minutos.</p>
        <p>¿No aparece? Mira en la carpeta de spam.</p>
        <button class="button button--primary button--large">Entendido</button>
      </form>`);
    $('h2', dialog).focus();
  };

  return {
    open: (mode: Mode, resetToken = '') => {
      token = resetToken;
      draw(mode);
      dialog.showModal();
      $<HTMLInputElement>('input', dialog).focus();
    },
    dispose: () => dialog.remove(),
  };
}

function explain(input: HTMLInputElement): string {
  const label = { username: 'tu nombre', email: 'tu email', password: 'una contraseña' }[input.name];
  if (input.validity.valueMissing) return `Escribe ${label}`;
  if (input.name === 'email') return 'Ese email no parece completo. Ejemplo: nombre@correo.es';
  if (input.name === 'password') return 'La contraseña necesita al menos 8 caracteres';
  return 'El nombre necesita al menos 2 caracteres';
}
