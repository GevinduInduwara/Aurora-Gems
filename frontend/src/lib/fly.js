// Sends a small copy of the picture into the bag.
export function flyToBag(img) {
  const bag = document.getElementById('bag-icon');
  if (!img || !bag || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const a = img.getBoundingClientRect(), b = bag.getBoundingClientRect(), size = Math.min(180, a.width);
  const copy = Object.assign(document.createElement('img'), { src: img.currentSrc || img.src, alt: '', className: 'fly' });
  const x = a.left + a.width / 2 - size / 2, y = Math.max(20, a.top + a.height / 2 - size / 2);
  Object.assign(copy.style, { left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size}px` });
  document.body.append(copy);
  const dx = b.left + b.width / 2 - (x + size / 2), dy = b.top + b.height / 2 - (y + size / 2);
  copy.animate([
    { transform: 'scale(1)', opacity: 1 },
    { transform: `translate(${dx * 0.45}px, ${dy * 0.7 - 50}px) scale(.55) rotate(12deg)`, opacity: 1, offset: 0.55 },
    { transform: `translate(${dx}px, ${dy}px) scale(.1) rotate(25deg)`, opacity: 0.5 },
  ], { duration: 850, easing: 'cubic-bezier(.45, 0, .3, 1)' }).finished.finally(() => {
    copy.remove();
    bag.animate([{ transform: 'none' }, { transform: 'translateY(4px) scale(1.2)' }, { transform: 'none' }], { duration: 350 });
  });
}
