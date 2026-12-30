# Forkit 🍽️

Create a lunch poll and share the link with your group. Anyone with the link can vote and see aggregate totals for 24 hours.

## Getting started

Use npm with Node.js 22.19 or later in the 22.x line, or Node.js 24 or newer.

```sh
npm ci
cp .env.example .env
npm run dev
```

Open the local URL printed by Vite. Leave `VITE_API_URL` blank to use the local Worker and local KV. Set `VITE_GOOGLE_CLIENT_ID` to a public Google OAuth client ID for Google sign-in. A manual profile also works. Values prefixed with `VITE_` are public in client builds. Keep credentials out of them.

Run `npm run lint`, `npm test`, `npm run build` and `npm audit` before submitting changes.

## How polls work

- Draft choices stay in the current browser, keyed to the local profile. Creating a link saves a fixed list of 1–50 names of up to 100 characters each. Later edits affect future links only.
- Treat the voting URL as an invitation. Anyone with it can read the choices and totals and submit a ballot. A local profile controls the editor UI only.
- The Worker tracks a random voter ID per browser and poll to discourage repeat votes. Clearing browser storage or changing browsers allows another vote. [Workers KV is eventually consistent](https://developers.cloudflare.com/kv/concepts/how-kv-works/), so simultaneous updates can overwrite one another. Use this for informal polls.
- The first visit after upgrading removes the old profile record. Google users sign in again. Existing poll links can read valid choices from the old list until they expire. The global list can no longer be edited through the API.

## Deployment

Build and release the client and `workers/voting-api.mjs` together. Configure a Cloudflare KV namespace binding named `SESSIONS_KV`. The Vite plugin writes client assets to `dist/client` and the Worker to `dist/forkit`. Keep the Worker bundle, source maps and generated configuration outside the public asset directory.

The default client uses same-origin `/sessions` routes. For a separate Pages site, publish only `dist/client` and set `VITE_API_URL` to the deployed Worker origin at build time, for example `https://api.fork-it.cc`. Set the Worker's `APP_ORIGIN` to the exact frontend origin if it differs from `https://fork-it.cc`. If using a different API origin, update `connect-src` in `public/_headers` as well.

`workers/session-api.mjs` is a separate legacy implementation. Its session links grant collaborative edit and delete access. Its Google proxy requires explicit opt-in via `ENABLE_LEGACY_GOOGLE_PROXY=true` and a Worker secret named `GOOGLE_PLACES_API_KEY`. Only enable that proxy behind access controls and quota limits.

## Technologies Used

- React
- TypeScript
- Vite
- Material UI
- Framer Motion
- Cloudflare Workers

## License

This project is licensed under the Apache 2.0 - see the LICENSE file for details.

## Acknowledgements

- Material UI for component library
- Framer Motion for animations
- Cloudflare for hosting and serverless functions
