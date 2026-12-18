# Ignition Forward staging site

The `whealan/` directory contains the standalone source for the Whealan IF website draft, Uru v93. Vercel runs the standalone Node build and serves only the generated `dist-whealan/` folder. The existing Astro application and its build scripts are separate.

To preview from the repository root, run `node build-whealan.mjs && python3 -m http.server 8080 --directory dist-whealan` and open http://localhost:8080/.

- `index.html` contains the 34 page sections, hash router, illustrations and motion. Direct links include `/#/team`, `/#/examples` and `/#/conversation`.
- `editorial/` contains the shared layout, typography, responsive styles and interactions. Fonts, portraits and share artwork ship locally.
- The logo and capacity chart animate on first view and respect reduced motion. The chart replay control restarts its sequence.
- The Uru comment interface, storage client and server are excluded. The contact form validates locally and shows the original preview message. It does not send submissions.

This is a staging configuration. It sets a no-index response header. Review the production build, form integration and indexing settings before any production rollout.
