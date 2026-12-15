// Builds the second language from index.html with a plain dictionary: { "original text": "translation" }.
// No runtime cost: each language is its own static page. Missing strings are listed and stop the build.
const ATTRS = ['alt', 'aria-label', 'title', 'placeholder', 'data-title', 'data-desc', 'href', 'value'];
const META = /name="(description|keywords|twitter:title|twitter:description)"|property="og:(title|description|locale)"/;
const clean = (text) => text.replace(/\s+/g, ' ').trim();
const worth = (text) => /\p{L}{2,}/u.test(text.replace(/&[a-z]+;/g, ''));

export function translate(html, dict) {
  const missing = new Set();
  const find = (raw, optional) => {
    const key = clean(raw);
    if (key in dict) return raw.replace(/^(\s*)[\s\S]*?(\s*)$/, (_, a, b) => a + dict[key] + b);
    if (!optional && worth(key)) missing.add(key);
    return raw;
  };
  let skip = '';
  const out = html.split(/(<!--[\s\S]*?-->|<[a-zA-Z/!](?:"[^"]*"|'[^']*'|[^>"'])*>)/).map((part, i) => {
    if (i % 2 === 0) return skip || !part.trim() ? part : find(part);
    if (part.startsWith('<!--')) return part;
    const close = part.match(/^<\/(script|style)/);
    if (close) { skip = ''; return part; }
    const open = part.match(/^<(script|style)\b/);
    if (open) skip = open[1];
    const isMeta = /^<meta/.test(part);
    if (isMeta && !META.test(part)) return part;
    const names = isMeta ? ['content'] : ATTRS;
    return part.replace(/([\w-]+)="([^"]*)"/g, (all, name, value) => {
      if (!names.includes(name) || /data-keep/.test(part)) return all;
      return `${name}="${find(value, name === 'href' || name === 'value')}"`;
    });
  }).join('');
  return { html: out, missing: [...missing] };
}
