import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { pages } from './pages.mjs';
import { populateCases, prepare, chapterLinks } from './prepare.mjs';

const site = new URL('./', import.meta.url);
const output = new URL('../dist-whealan/', site);
const origin = 'https://www.ignitionforward.com';
const production = process.env.VERCEL_ENV === 'production';
const paths = Object.fromEntries(Object.entries(pages).map(([key, [path]]) => [key, path]));
const dom = new JSDOM(await readFile(new URL('index.html', site), 'utf8'));
const { document } = dom.window;
const main = document.querySelector('main');
const add = (parent, name, attrs, text) => {
  const node = document.createElement(name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (text) node.textContent = text;
  parent.append(node);
  return node;
};

// The review notes are internal, even on preview deployments.
document.querySelector('[data-anchor="form-how"]')?.remove();
populateCases(document);
prepare(document);
chapterLinks(document);
document.querySelector('#partner-case').remove();
document.documentElement.dataset.look = 'kinetic';

const directory = add(main, 'section', { class: 'page legal-page', 'data-page': 'sitemap', 'data-title': 'Sitemap' });
add(add(directory, 'div', { class: 'hero wrap legal-head', 'data-first': '' }), 'h1', {}, 'Sitemap');
const directoryBody = add(directory, 'div', { class: 'sec wrap legal-copy directory' });
let list;
for (const [key, [path, title]] of Object.entries(pages)) {
  if (key === 'sitemap') continue;
  const group = {home:'Ignition Forward', news:'Company and policies'}[key] ||
    (key.startsWith('group-') && document.querySelector('[data-page="' + key + '"]').dataset.title);
  if (group) {
    const part = add(directoryBody, 'section', {});
    add(part, 'h2', {}, group);
    list = add(part, 'ul', {});
  }
  const label = document.querySelector('[data-page="' + key + '"]').dataset.title;
  add(add(list, 'li', {}), 'a', { href: path }, key === 'home' ? title : label.replace(/\.$/, ''));
}

// Use native links and real section targets, including links opened in a new tab.
for (const link of document.querySelectorAll('a[data-go]')) {
  const {go, at} = link.dataset;
  if (!paths[go]) throw new Error('Unknown link: ' + go);
  link.setAttribute('href', paths[go] + (at ? '#' + at : ''));
}
for (const el of main.querySelectorAll('[data-anchor]')) {
  if (!el.id) el.id = el.dataset.anchor;
}
const sections = [...main.children];
if (sections.length !== Object.keys(pages).length ||
    new Set(sections.map(el => el.dataset.page)).size !== sections.length ||
    new Set(Object.values(paths)).size !== sections.length) throw new Error('Check page inventory');
main.replaceChildren();

// Old bookmarks from Uru still land on the corresponding page and section.
const legacy = add(document.head, 'script', {}, `
(() => {
  const paths = ${JSON.stringify(paths)};
  window.__pages = Object.keys(paths);
  function followBookmark() {
    const old = /^#\\/([a-z0-9-]+)(?:\\/([a-z0-9-]+))?$/.exec(location.hash);
    if (!old) return;
    let [, key, section] = old;
    if (key === 'seat-home-builder') key = 'group-specialists';
    if (key.startsWith('careers-')) { section ||= key.slice(8); key = 'careers'; }
    if (Object.hasOwn(paths, key)) location.replace(paths[key] + location.search + (section ? '#' + section : ''));
  }
  followBookmark();
  addEventListener('hashchange', followBookmark);
})();`);
document.head.querySelector('style').before(legacy);
if (!production) add(document.head, 'meta', { name: 'robots', content: 'noindex, nofollow' });
const canonical = add(document.head, 'link', {rel:'canonical'});
const ogUrl = add(document.head, 'meta', {property:'og:url'});
document.querySelector('[property="og:image"]').content = origin + '/share.png';
const schema = add(document.head, 'script', {type:'application/ld+json'});
const org = { '@type':'Organization', '@id':origin+'/#organization', name:'Ignition Forward',
  url:origin+'/', logo:origin+'/icon-180.png', sameAs:['https://www.linkedin.com/company/107269513/'] };
const website = { '@type':'WebSite', '@id':origin+'/#website', name:org.name, url:org.url, publisher:{'@id':org['@id']} };

await mkdir(output, {recursive:true});
const save = (name, data) => writeFile(new URL(name, output), data);
const assets = new Set(['editorial/contact.mjs', 'editorial/contact-fields.mjs', 'icon-180.png', 'favicon.ico', 'ignition-forward.png', 'share.png']);
for (const tag of document.querySelectorAll('link[rel="stylesheet"], script[src]')) {
  const path = tag.getAttribute('href') || tag.getAttribute('src');
  if (path.startsWith('/')) assets.add(path.slice(1));
}
for (const section of sections) {
  const key = section.dataset.page;
  const [path, title, description] = pages[key];
  const url = origin + path;
  main.replaceChildren(section);
  section.hidden = false;
  for (const link of document.querySelectorAll('.nav a, .foot-legal a')) {
    if (link.getAttribute('href') === path) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.title = title + ' | Ignition Forward';
  document.querySelector('[property="og:title"]').content = document.title;
  document.querySelector('[property="og:description"]').content = description;
  document.querySelector('meta[name="description"]').content = description;
  canonical.href = url;
  ogUrl.content = url;
  const page = {
    '@type': ({team:'AboutPage', conversation:'ContactPage', examples:'CollectionPage', sitemap:'CollectionPage'})[key] || 'WebPage',
    '@id':url+'#webpage', url, name:document.title, description, inLanguage:'en',
    isPartOf:{'@id':website['@id']}, publisher:{'@id':org['@id']}
  };
  if (key.startsWith('seat-') || key.startsWith('group-') || ['home','how-we-work','executives','portfolio'].includes(key)) {
    page.mainEntity = {'@type':'Service', name:title.split(' | ')[0], description, provider:{'@id':org['@id']}};
  }
  if (key === 'examples') {
    page.mainEntity = {'@type':'ItemList',itemListElement:[...section.querySelectorAll('article[data-example]')].map((row,i) => {
      if (!row.id) row.id = row.dataset.example;
      return {'@type':'ListItem', position:i+1, name:row.querySelector('h3').textContent.trim(),url:url+'#'+row.id};
    })};
  }
  schema.textContent = JSON.stringify({'@context':'https://schema.org','@graph':[org,website,page]}).replaceAll('<','\\u003c');
  const html = dom.serialize();
  for (const item of html.matchAll(/\/(photos|fonts|editorial)\/[\w.-]+\.(jpg|webp|woff2)/g)) assets.add(item[0].slice(1));
  await save(key === 'home' ? 'index.html' : path.slice(1)+'.html', html);
}
for (const asset of assets) {
  const dest = new URL(asset,output);
  await mkdir(new URL('.',dest),{recursive:true});
  await copyFile(new URL(asset, site), dest);
  if (asset.endsWith('.css')) {
    const css = await readFile(dest,'utf8');
    for (const match of css.matchAll(/\/(fonts|editorial)\/[\w.-]+\.(woff2|webp)/g)) assets.add(match[0].slice(1));
  }
}
await save('sitemap.xml', [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...Object.values(paths).map(path => '  <url><loc>'+origin+path+'</loc></url>'),
  '</urlset>', ''
].join('\n'));
await save('robots.txt', production ? 'User-agent: *\nAllow: /\n\nSitemap: '+origin+'/sitemap.xml\n' : 'User-agent: *\nDisallow: /\n');
await save('llms.txt', [
  '# Ignition Forward', '', '> '+pages.home[2], '', '## Pages', '',
  ...Object.values(pages).map(([path,title,description]) => '- ['+title+']('+origin+path+'): '+description), ''
].join('\n'));
console.log('Built '+sections.length+' pages for '+(production?'production':'preview'));
