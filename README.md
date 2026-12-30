# Fork It

Plan a meal or a short adventure, spin a fork to settle a choice, or let friends vote.

## Try it locally

Use Node.js 24 and npm. Run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. The Cloudflare Vite plugin runs the voting Worker with local KV storage. Leave `VITE_API_URL` unset so the browser uses the same origin for `/sessions`. No environment file, Google account or API key is required.

Before submitting changes, run `npm run lint`, `npm test -- --runInBand`, `npm run build` and `npm audit`.

## Make a plan

- Select the location in the header to change the default **Soho, London**. Pick a group size, budget per person in pounds and time limit. Choose **Eat**, **Explore** or **Surprise me**, then press **Fork it!**
- Reroll for another itinerary, save it for later or start checking off stops. Open **My adventures** in the same browser to resume.
- Open **Decide** to customise the wheel and spin. Use **Start a group** or **Invite** to share a poll and turn a winning choice into a plan.

The planner builds itineraries in the browser from [bundled suggestions](src/adventures/plans.ts). Soho has street-specific clues. Shoreditch, Bristol and Manchester have suggested starting points. Other areas use general prompts. Check prices, opening times and travel distances yourself.

The site makes no Google API requests. **Search Maps** opens an Apple Maps search with the stop and area you selected. Planning and spinning do not require a map service.

## Privacy and group voting

The browser stores your optional display name, area, adventures, progress and poll drafts locally. Clearing site data removes them. There is no account sync.

Creating a poll sends a fixed list of 1–50 choices of up to 100 characters each to [the voting Worker](workers/voting-api.mjs). Anyone with the link can view choices, vote and see totals for 24 hours. Share the link only with your group.

The Worker stores choices, totals and random per-poll voter IDs in Cloudflare KV. Voting requires browser storage. Changing browsers or clearing site data can allow another vote. Simultaneous updates can overwrite one another, so use polls for informal decisions. Visible poll pages refresh totals every five seconds and slow down on errors, which uses Worker requests and KV reads.

## Deploy with Cloudflare Workers Builds

Connect the Worker to `jsaveker/fork-it-app` through the Cloudflare GitHub integration. Grant access to just that repository. Use the repository root and these settings for the redesigned site.

| Setting | Value |
| --- | --- |
| Worker name | `fork-it-app` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` once the redesign is on the production branch |
| Preview builds | Enabled |
| Preview command | `npx wrangler preview` |

For a new Worker, enable **Preview** under **Domains → Worker URL** in Cloudflare so that the first branch build has a `workers.dev` URL. Use a branch preview to check the site before releasing it from `main`. During the transition, the dashboard runs the deploy command only when `src/web/Planner.tsx` exists and [wrangler.toml](wrangler.toml) names the new Worker. This skips the previous app on `main`. After merging, use the plain deploy command above. The configuration leaves custom domains and DNS unchanged.

Wrangler deploys the Vite client and voting Worker together and provisions the production `SESSIONS_KV` binding on first deploy. The build needs permission to create KV namespaces. Branch previews share the existing `forkit-sessions_preview` namespace, isolated from production. For another account, point `previews.kv_namespaces` at a test namespace in that account. Cloudflare hosting, builds and storage are subject to your account’s usage limits.

Verify a preview by opening `/decide`, creating a group link and voting in a second browser. Check that the first browser shows the updated count.

## License

[Apache 2.0](LICENSE)
