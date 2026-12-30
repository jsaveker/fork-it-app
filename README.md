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

- New visits start in **Austin, TX** with a budget in US dollars. Use the location in the header to change cities. Pick a group size, per-person budget and time limit. Choose **Eat**, **Explore** or **Surprise me**, then press **Fork it!**
- Reroll for another itinerary, save it for later or start checking off stops. Open **My adventures** in the same browser to resume.
- Open **Decide** to customise the wheel and spin. Use **Start a group** or **Invite** to share a poll and turn a winning choice into a plan.

The planner builds itineraries in the browser from [bundled suggestions](src/adventures/plans.ts). The [city picker](src/adventures/locations.ts) recognizes Austin, Austin TX, Austin Texas and ATX, including common punctuation and capitalization variants. Soho, Shoreditch, Bristol and Manchester retain UK suggestions and pound budgets. Other destinations get general prompts with a choice of USD or GBP. Changing currency keeps the same numerical spending limit. Saved adventures keep their original city and currency.

## Austin picks

The [Austin routes](src/adventures/austin.ts) use named stops for each wheel choice and four no-purchase outings. Map links include the address or intersection. Check menus, hours, access and travel time before heading out. Pricing, availability and walking directions are not live.

| Outing | Places and source links |
| --- | --- |
| Dumplings | [Wu Chow](https://www.wuchowaustin.com/downtown) and [Republic Square](https://www.austintexas.gov/parks/park-directory) |
| Tacos | [Veracruz All Natural at The LINE](https://www.veracruzallnatural.com/locations/) and the [Mexic-Arte Museum exterior](https://mexic-artemuseum.org/visit/) |
| Pizza | [Home Slice](https://homeslicepizza.com/location/south-congress/) and [Jo’s Coffee](https://www.joscoffee.com/) on South Congress |
| Ramen | [Ramen Tatsu-Ya](https://www.ramen-tatsuya.com/locations) and [Plaza Saltillo](https://www.austintexas.gov/parks/park-directory) |
| Sculpture walk | [Monochrome for Austin](https://landmarks.utexas.edu/artwork/monochrome-austin) and [Clock Knot](https://landmarks.utexas.edu/blogs/conservation-update-clock-knot) |
| Gardens | [Waterloo Park](https://waterloogreenway.org/visit/) and its [Skywalk](https://waterloogreenway.org/take-a-scenic-stroll-down-the-suzanne-deal-booth-skywalk/) |
| Books and views | [Austin Central Library](https://library.austintexas.gov/central-library) and the [Roof Garden](https://library.austintexas.gov/node/1734923) |
| Architecture | [Texas Capitol Visitors Center and Capitol grounds](https://tspb.texas.gov/plan/hours/hours.html) |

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
