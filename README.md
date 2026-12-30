# Fork It

Five games for settling decisions and getting a group playing. The responsive website serves the type, artwork, questions and challenges locally. No account, location access, map service, external game API or Google credentials are required.

## Play

| Game | How it works |
| --- | --- |
| [Spin it](src/play/Spin.tsx) | Type two choices on desktop or open the wheel to enter up to eight. Pick the answer you’re hoping for before revealing the random result. |
| [Battle it](src/play/Battle.tsx) | Edit a bracket of four or eight contenders. Choose each winner yourself or invite friends. A fork flip resolves tied votes. |
| [Party mode](src/play/Party.tsx) | Set the names of two to eight players in seating order. Flick the fork or press the spin button to pick a player and a dare. |
| [Hot takes](src/play/Hot.tsx) | Take turns voting on one device or share a room for secret votes. Reveal percentages, then move to the next question. |
| [Surprise me](src/play/Surprise.tsx) | Choose a timed challenge, start the clock and mark it complete. Pause or draw a different card at any time between challenges. |

**My games** keeps up to 30 recent results on this browser. Choose a result to open its game again. Unfinished single-device games reset when you leave. Select the robot in the header to choose from 16 avatars. Your choice stays in this browser and also appears in the first seat in Party mode.

## Local development

Use Node.js 24 and npm. The Cloudflare Vite plugin serves the website and the same-origin Worker with local Durable Objects and KV. No environment file is needed.

```sh
npm ci
npm run dev
```

Run the checks before pushing.

```sh
npm run lint
npm test -- --runInBand
npm run build
npm audit
```

## Multiplayer

Use **Invite** in Battle it or Hot takes. Select the eight-character code to copy a link. Guests can open the link or use **Join room**. Use separate browser profiles or devices to test independent voters. Only the original host browser can reveal totals or advance the room. Wait for the expected number of votes before revealing.

The [room Worker](workers/rooms.mjs) uses one SQLite-backed Durable Object per room. It stores questions, bracket state, a private host key, aggregate counts and random per-room voter IDs. No selection is stored against a voter. Advancing a round clears the counts and voter list. Rooms expire after 24 hours. Anyone with the code can participate and see aggregate results once revealed. Keep codes within your group. This is casual voting. Browser storage is needed for rooms, and clearing storage can lose host access or allow another vote. Each reveal takes a snapshot of the votes visible at that point.

Room views poll every four seconds during active play. Polling slows when idle or on errors and pauses in hidden tabs. Polls use Worker requests and Durable Object operations. Playing on a single device needs no room requests. The older poll API still uses KV.

## Cloudflare deployments

The GitHub integration on the **fork-it-app** Worker builds branches from the repository root using `npm run build` and publishes preview versions with `npx wrangler preview`. The Worker serves the built client, with `/sessions` requests routed to the Worker first. Each branch preview has its own room namespace. The legacy preview KV binding in [wrangler.toml](wrangler.toml) uses the existing preview namespace and is separate from production.

Push the feature branch and inspect the Cloudflare check for its preview link. Verify the games and a shared vote from two browsers on the same preview URL. Merging into `main` runs `npx wrangler deploy` through the GitHub integration. The production Worker serves [fork-it.cc](https://fork-it.cc/) on the apex domain.

## License

[Apache 2.0](LICENSE). Font licenses are included in [public/licenses](public/licenses).
