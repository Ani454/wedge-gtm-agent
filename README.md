# wedge.

**An AI go-to-market agent.** Enter a competitor's domain (try `fal.ai`). Wedge reads what the competitor's users complain about on Reddit and turns it into a ready-to-send campaign for [Runware](https://runware.ai): scored pain themes, an ICP, real buyers with verified work emails, meme cold emails and ad images.

**Demo:** https://wedge-mu.vercel.app/wedge. Run `fal.ai` to see how it works: it replays a saved run on real fal.ai data, with no API calls. Live runs on any competitor need your own keys and `NEXT_PUBLIC_LIVE_MODE=true`.

Built at the **Ship an Agent hackathon**, then rebuilt and extended with re-running buyers and memes from a saved run, and a buyer search log that shows how each contact was found. A version that sells any product (not only Runware) is on the [`multi-product`](https://github.com/Ani454/wedge-gtm-agent/tree/multi-product) branch.

## What you get

- **Where it hurts:** 3–6 pain themes from real Reddit posts, each scored and backed by quotes checked word for word against the source.
- **Who buys:** an ICP (verticals, titles, company size) and the reasoning behind it.
- **The buying committee:** a named person per target account, ranked by title, with a work email when one can be found.
- **Cold email, memeified:** one short email per buyer built around a meme (Office / Drake templates via memegen.link).
- **Ads, ready:** one ad image per top pain.

```
competitor domain
  → 01 Signals   Glasser   Reddit search (2 queries)
  → 02 ICP       Claude    noise filter, pain themes + scores, ICP, ad angles; every quote checked word for word
  → 03 Buyers    Glasser   accounts (lookalikes of Runware's customers + Claude's picks) → role finder → email finder
  → 04 Emails    Claude    one meme email per buyer, rendered with memegen.link (Office / Drake templates)
  → 05 Ads       Runware   ad images (runware:100@1, 1280×640), one batched call
```

Score = 50% volume + 30% negativity + 20% recency.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in the three keys
npm run dev                  # http://localhost:3000/wedge
```

## Environment variables

| Name | Required | Notes |
|---|---|---|
| `ANTHROPIC_API_KEY` | yes | Claude (Sonnet 5.5 `claude-sonnet-5-5` at `low` effort by default; override with `CLAUDE_MODEL` / `CLAUDE_EFFORT`) |
| `GLASSER_API_KEY` | yes | https://app.glasser.ai/keys |
| `RUNWARE_API_KEY` | yes | Runware dashboard |
| `NEXT_PUBLIC_LIVE_MODE` | no | Off by default: only the saved fal.ai run is served. `true` (plus the three keys) runs any competitor live. Redeploy after changing it. |
| `MASK_EMAILS` | no | `true` (default) shows `d***@krea.ai`; `false` shows full addresses and enables "Open in mail app" |
| `MEME_CUSTOM_TEMPLATES` | no | Extra meme templates on your own image URLs, e.g. the "I declare bankruptcy" still. See `.env.example`. |

Keys stay on the server (`app/api/wedge/route.ts`); the browser never sees them.

## Deploy to Vercel

1. Push this folder to a GitHub repo.
2. In Vercel: **Add New → Project → Import** the repo. Framework preset: Next.js (auto-detected). No build settings to change.
3. Under **Environment Variables**, add `ANTHROPIC_API_KEY`, `GLASSER_API_KEY`, `RUNWARE_API_KEY` (and `MASK_EMAILS=true`).
4. Deploy. The app lives at `https://<project>.vercel.app/wedge`.

Or from the terminal: `npx vercel` then `npx vercel --prod`, adding the env vars with `npx vercel env add`.

A full run takes about 1–3 minutes. The API route sets `maxDuration = 300`, which works on Vercel's Hobby plan with Fluid Compute (on by default for new projects). If a run is cut off at 60s, check that Fluid Compute is enabled under Project → Settings → Functions.

## Where things are

- `lib/product.ts`: the product being sold (Runware), its pitch and published customers
- `lib/glasser.ts`: Glasser Solutions API (`social_research`, `people_search`, `company_intelligence`)
- `lib/claude.ts`: the two Claude calls with Zod structured output
- `lib/memes.ts`: meme templates + memegen.link URL builder
- `lib/runware.ts`: batched image inference
- `lib/pipeline.ts`: the 5 steps, streamed to the page as NDJSON
- `app/wedge/*`: Home, Archives (runs saved in the browser's localStorage), Slides
- `components/Marks.tsx`: sponsor badges; drop real logos in `public/logos/` and flip `USE_LOGO_FILES`

## Built with

Next.js 15 · React 19 · TypeScript · [Claude](https://www.anthropic.com) (structured output with Zod) · [Glasser](https://glasser.ai) (Reddit, people and company data) · [Runware](https://runware.ai) (images) · [memegen.link](https://memegen.link) · Vercel
