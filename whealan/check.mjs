// Exercise the generated files like a reader without JavaScript.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { pages } from './pages.mjs';

const output = new URL('../dist-whealan/', import.meta.url);
const read = name => readFileSync(new URL(name, output), 'utf8');
const production = process.env.VERCEL_ENV === 'production';
const origin = 'https://www.ignitionforward.com';
const xml = new JSDOM(read('sitemap.xml'), {contentType:'text/xml'}).window.document;
const urls = [...xml.querySelectorAll('loc')].map(tag => tag.textContent);
const ai = read('llms.txt');
const robots = read('robots.txt');
assert.equal(robots.includes('Sitemap: '+origin+'/sitemap.xml'),production);
assert.equal(robots.includes('Disallow: /'),!production);
assert.deepEqual(urls,Object.values(pages).map(([path])=>origin+path));

const ids = new Map(), links = [], titles = new Set(), descriptions = new Set();
for (const [key, [path]] of Object.entries(pages)) {
  const url = origin+path;
  const html = read(key === 'home' ? 'index.html' : path.slice(1)+'.html');
  const dom = new JSDOM(html,{url});
  const doc = dom.window.document;
  assert.equal(doc.querySelectorAll('main > .page').length,1);
  assert.equal(doc.querySelector('main > .page:not([hidden])').dataset.page,key);
  assert.equal(doc.querySelectorAll('h1').length,1,path);
  assert.equal(doc.querySelector('link[rel="canonical"]').href,url);
  assert.equal(doc.querySelector('[property="og:url"]').content,url);
  assert.equal(doc.querySelector('[property="og:title"]').content,doc.title);
  assert.equal(!!doc.querySelector('meta[name=robots][content*=noindex]'),!production);
  assert.ok(ai.includes(']('+url+')'));
  assert.ok(!html.includes('data-team-only') && !html.includes('How this form works'));
  titles.add(doc.title);
  descriptions.add(doc.querySelector('meta[name=description]').content);
  const graph = JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent)['@graph'];
  assert.equal(graph.at(-1).url,url);
  ids.set(path,new Set([...doc.querySelectorAll('[id]')].map(el=>el.id)));
  for (const a of doc.querySelectorAll('a[href]')) {
    assert.ok(!a.getAttribute('href').startsWith('#/'),a.href);
    if (a.origin === origin) links.push([path,new URL(a.href)]);
  }
  for(const asset of doc.querySelectorAll('img,script[src],link[rel=stylesheet],link[rel*=icon]')){
    const filename = new URL(asset.src || asset.href).pathname.slice(1);
    assert.ok(existsSync(new URL(filename,output)),filename);
  }
  if(key==='home') assert.equal(doc.title,'AI Implementation Services for Expert-Led Firms | Ignition Forward');
  if(key==='home'||key==='examples'){
    assert.ok(html.includes('AI workflow automation for <strong>meeting prep</strong> and <strong>follow up</strong>'));
    assert.ok(html.includes('Build one brief to review before your next Quarterly meeting'));
    assert.equal(doc.querySelectorAll('figure.testimonial').length,6);
  }
  if(key==='examples'){
    assert.equal(doc.querySelectorAll('article[data-example] h3').length,20);
    assert.equal(graph.at(-1).mainEntity.itemListElement.length,20);
  }
  if(key==='seat-executive-coach'){
    assert.match(doc.querySelector('.hero').textContent,/For EOS Implementers, we’d pull together.*next Quarterly\./);
    assert.doesNotMatch(doc.querySelector('.hero').textContent,/Level 10/);
  }
  dom.window.close();
}
for(const [from,to] of links){
  assert.ok(ids.has(to.pathname),from+' -> '+to.href);
  if(to.hash) assert.ok(ids.get(to.pathname).has(to.hash.slice(1)),from+' -> '+to.href);
}
assert.equal(titles.size,urls.length);
assert.equal(descriptions.size,urls.length);
console.log('Verified '+ids.size+' pages and '+links.length+' internal links.');
