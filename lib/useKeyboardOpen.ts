import { useEffect } from 'react';

const typing = () => !!document.activeElement?.matches('input, textarea, select');

/** Android shrinks the page for the on-screen keyboard. Marking it lets the bottom bar step aside instead of sitting on top of the keys. */
export function useKeyboardOpen() {
  useEffect(() => {
    if (!matchMedia('(pointer: coarse)').matches) return;
    let width = innerWidth;
    let tallest = innerHeight;
    const check = () => {
      if (innerWidth !== width) { width = innerWidth; tallest = innerHeight; }
      tallest = Math.max(tallest, innerHeight);
      document.documentElement.toggleAttribute('data-keyboard', typing() && tallest - innerHeight > 150);
    };
    const left = () => setTimeout(check);
    addEventListener('resize', check);
    document.addEventListener('focusout', left);
    return () => {
      removeEventListener('resize', check);
      document.removeEventListener('focusout', left);
      document.documentElement.removeAttribute('data-keyboard');
    };
  }, []);
}
