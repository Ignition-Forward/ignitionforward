# Ignition Forward staging site

Vercel builds the site from `whealan/` independently of the legacy Astro app.
From the repository root, run:

```sh
npm ci --prefix whealan --ignore-scripts
node build-whealan.mjs
node whealan/check.mjs
```

Use a static server that resolves clean URLs to HTML files, such as `npx serve dist-whealan`. The homepage, `/team`, `/examples`, `/executive-coach` and `/conversation` are separate documents. Old links such as `/#/examples/finance` resolve to `/examples#finance`.

## Publishing and discovery

- Edit content in `whealan/index.html`. Each top-level page has a unique `data-page` key. Keep its path, search title and description in `whealan/pages.mjs`.
- `prepare.mjs` builds case studies and testimonials before splitting the pages. The build excludes the internal form walkthrough. No Uru comments or storage client are deployed.
- `build.mjs` emits HTML, canonical links, social metadata, structured data, `/sitemap`, `/sitemap.xml`, `/robots.txt` and `/llms.txt`. Canonicals and discovery files point to https://www.ignitionforward.com. Preview pages have a noindex meta tag and previews block crawling. Only a Vercel production build enables crawling.
- `check.mjs` checks the generated documents, links, fragments, assets, content and discovery files with scripts disabled. Set `VERCEL_ENV=production` for both build and check to test production output locally.
- Before a production rollout, confirm the canonical domain, review remaining legacy paths, verify testimonial permissions and connect the contact form. The form still validates locally and sends nothing. Submit the production sitemap to search tools after the domain serves this build.
