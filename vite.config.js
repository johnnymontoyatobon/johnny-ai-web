import { defineConfig } from 'vite';
import { secondLanguage } from './i18n/plugin.js';
import es from './i18n/es.js';

export default defineConfig({
  plugins: [secondLanguage({
    base: 'en',
    alt: 'es',
    origin: 'https://johnny-ai.netlify.app',
    dict: es,
    raw: [
      ['"jobTitle":"AI Architect and AI Content Creator"', '"jobTitle":"Arquitecto de IA y creador de contenido con IA"'],
      ['https://supermegaia.com/en/', 'https://supermegaia.com/'],
    ],
  })],
});
