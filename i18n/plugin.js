import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { translate } from './translate.js';

// After the build, writes dist/<alt>/index.html from dist/index.html and links both pages with hreflang.
export function secondLanguage({ base, alt, origin, dict, raw = [] }) {
  let outDir = 'dist';
  return {
    name: 'second-language',
    apply: 'build',
    configResolved(config) { outDir = resolve(config.root, config.build.outDir); },
    async closeBundle() {
      const source = await readFile(resolve(outDir, 'index.html'), 'utf8');
      const { html, missing } = translate(source, dict);
      if (missing.length) throw new Error(`[i18n] ${missing.length} strings without "${alt}" translation:\n- ${missing.join('\n- ')}`);
      const url = { [base]: `${origin}/`, [alt]: `${origin}/${alt}/` };
      const finish = (page, lang) => {
        const links = [
          `<link rel="canonical" href="${url[lang]}">`,
          `<link rel="alternate" hreflang="${base}" href="${url[base]}">`,
          `<link rel="alternate" hreflang="${alt}" href="${url[alt]}">`,
          `<link rel="alternate" hreflang="x-default" href="${url[base]}">`,
          `<meta property="og:url" content="${url[lang]}">`,
        ].join('\n  ');
        return page
          .replace(/\s*<link rel="canonical"[^>]*>/, '').replace(/\s*<meta property="og:url"[^>]*>/, '')
          .replace('</title>', `</title>\n  ${links}`)
          .replace(/<html lang="[^"]*"/, `<html lang="${lang}"`)
          .replace(/(<a [^>]*data-lang="(\w+)"[^>]*?)(\s+aria-current="true")?>/g, (_, tag, l) => (l === lang ? `${tag} aria-current="true">` : `${tag}>`));
      };
      let altPage = finish(html, alt);
      for (const [from, to] of raw) {
        if (!altPage.includes(from)) throw new Error(`[i18n] not found: ${from}`);
        altPage = altPage.replaceAll(from, to);
      }
      await mkdir(resolve(outDir, alt), { recursive: true });
      await writeFile(resolve(outDir, alt, 'index.html'), altPage);
      await writeFile(resolve(outDir, 'index.html'), finish(source, base));
    },
  };
}
