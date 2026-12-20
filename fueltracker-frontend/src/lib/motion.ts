const still = matchMedia('(prefers-reduced-motion: reduce)');

/** Los [data-reveal] suben al asomar. Sin JS o con menos movimiento, el contenido ya está a la vista. */
export function reveal(root: HTMLElement): () => void {
  if (still.matches) return () => {};
  const items = [...root.querySelectorAll<HTMLElement>('[data-reveal]')];
  items.forEach((el) => el.classList.add('will-reveal'));
  const observer = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-revealed');
    observer.unobserve(e.target);
  }));
  items.forEach((el) => observer.observe(el));
  return () => observer.disconnect();
}
