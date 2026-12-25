const plugin = require('tailwindcss/plugin');

/** @type {import('tailwindcss').Config} */
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

// Colours are roles, defined once for light and dark in app/globals.css.
module.exports = {
  darkMode: 'class',
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    colors: {
      transparent: 'transparent', current: 'currentColor', white: '#fff', black: '#000',
      frame: token('frame'), page: token('page'), card: token('card'), sunk: token('sunk'), line: token('line'),
      ink: token('ink'), soft: token('soft'),
      // brand: fills with white text on top. The -ink versions are for text.
      brand: { DEFAULT: token('brand'), dark: token('brand-dark'), ink: token('brand-ink'), tint: token('brand-tint') },
      money: { ink: token('money-ink'), tint: token('money-tint') },
      warn: { ink: token('warn-ink'), tint: token('warn-tint') },
    },
    // Radius follows size: small things 6, controls 8, cards 12, dialogs 16.
    borderRadius: { none: '0', sm: '4px', DEFAULT: '6px', md: '8px', lg: '12px', xl: '16px', case: '28px', full: '9999px' },
    fontSize: {
      xs: ['0.8125rem', '1.25rem'], sm: ['0.9375rem', '1.5rem'], base: ['1rem', '1.65rem'], lg: ['1.1875rem', '1.75rem'],
      xl: ['1.5rem', '2.1rem'], '2xl': ['2rem', '2.7rem'], '3xl': ['2.75rem', '3.6rem'],
    },
    extend: {
      fontFamily: { sans: ['var(--font-body)', 'system-ui', 'sans-serif'], display: ['var(--font-display)', 'var(--font-body)', 'sans-serif'] },
    },
  },
  plugins: [plugin(({ addVariant }) => {
    // Small controls are for a mouse. A tablet is as wide as a laptop but is used with a finger.
    addVariant('mouse', '@media (min-width: 768px) and (pointer: fine)');
    // Tablet: the side of the case shrinks to a rail so the work gets the width.
    addVariant('rail', '@media (min-width: 768px) and (max-width: 1279.98px)');
    // A phone on its side.
    addVariant('short', '@media (min-width: 768px) and (max-height: 500px)');
  })],
};
