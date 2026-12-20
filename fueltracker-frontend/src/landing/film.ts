import { $, html, mount } from '../lib/html';
import { icon } from '../lib/icons';
import { tr } from '../lib/i18n';

const TALL = matchMedia('(max-aspect-ratio: 1/1)');

/** Con menos movimiento, ahorro de datos o red lenta se queda la imagen fija; el vídeo solo se baja si lo piden. */
function wantsStill(): boolean {
  const net = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return matchMedia('(prefers-reduced-motion: reduce)').matches || !!net?.saveData || /2g|3g/.test(net?.effectiveType ?? '');
}

/** El vídeo del garaje. Su primer fotograma es la imagen fija, así que entra sin salto. */
export function startFilm(stage: HTMLElement, button: HTMLButtonElement): () => void {
  const video = $<HTMLVideoElement>('video', stage);
  let wanted = !wantsStill();
  let seen = false;

  const label = () => {
    mount(button, html`${icon(video.paused ? 'play' : 'pause')}<span>${video.paused ? tr('Video', 'Vídeo') : tr('Pause', 'Pausa')}</span>`);
    button.setAttribute('aria-label', video.paused ? tr('Play the video', 'Reproducir el vídeo') : tr('Pause the video', 'Pausar el vídeo'));
  };
  const play = () => {
    // Tras un fallo de red hay que volver a poner la dirección para que lo intente de nuevo.
    if (!video.src || video.error) video.src = `${import.meta.env.BASE_URL}video/${TALL.matches ? 'garaje-vertical' : 'garaje'}.mp4`;
    // Si el móvil no deja arrancarlo solo (ahorro de batería), queda la imagen y el botón.
    video.play().catch(label);
  };
  const turn = () => {
    stage.classList.remove('is-live');
    video.removeAttribute('src');
    video.load();
    if (wanted && seen) play();
  };
  // El garaje se queda debajo del resto de la página: tapado no hace falta que siga girando.
  const observer = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    button.hidden = !seen;
    if (!wanted) return;
    if (seen) play(); else video.pause();
  });

  video.addEventListener('playing', () => stage.classList.add('is-live'));
  video.addEventListener('error', () => video.pause());
  video.addEventListener('play', label);
  video.addEventListener('pause', label);
  button.addEventListener('click', () => { wanted = video.paused; if (wanted) play(); else video.pause(); });
  TALL.addEventListener('change', turn);
  observer.observe($('.hero__mark'));
  label();
  return () => { TALL.removeEventListener('change', turn); observer.disconnect(); video.pause(); video.removeAttribute('src'); video.load(); };
}
