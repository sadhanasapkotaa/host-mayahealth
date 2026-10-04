import { semanticColors, radius, spacingScale } from './tokens';

export default {
  theme: {
    colors: Object.fromEntries(Object.keys(semanticColors).map(key => [key, `var(--${key})`])),
    borderRadius: Object.fromEntries(Object.keys(radius).map(key => [key, `var(--radius-${key})`])),
    extend: { spacing: Object.fromEntries(Object.keys(spacingScale).map(key => [`brand-${key}`, `var(--space-${key})`])) },
  },
};
