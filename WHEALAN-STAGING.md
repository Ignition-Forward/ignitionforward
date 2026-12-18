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
- Before a production rollout, confirm the canonical domain, review remaining legacy paths, verify testimonial permissions and provision separate production intake credentials. Submit the production sitemap to search tools after the domain serves this build.

## Website conversations

The form posts to the same origin at `/api/conversation`. Its public scripts share validation with the Vercel function. A signed ticket, a hidden trap, input checks and rate limits screen submissions. Only the prior same-site path from the route inventory is stored. A missing or external referrer is marked Direct or unknown. No query string is sent to Uru.

The preview branch uses sensitive Vercel variables `IF_FORM_SECRET` (random HMAC key), `IF_INTAKE_KEY` (base64 Ed25519 PKCS8 DER private key), and `IF_INTAKE_URL` (pinned HTTPS release endpoint ending in `/submit`). No key goes in static assets. The matching public verification key lives in `whealan/intake/receive.mjs`. This directory is the source for the separate Website intake service in Ignition Forward. A Git push deploys the site and Vercel function only. For service changes, validate and publish a new Uru release, pin its restricted visitor link and update the branch endpoint before redeploying.

The Website conversations dataset holds the six visible fields, source, environment, UTC time, delivery state and keyed hashes for abuse prevention and retries. The service accepts up to two submissions per email, six per network address and 100 total per rolling hour. Check any pending or needs review entries against the Howdy sent folder before resending. A mail timeout can occur after delivery. Visitors only see confirmation after storage succeeds.

Run `node --test whealan/contact.test.mjs` for isolated tests without sending mail.
