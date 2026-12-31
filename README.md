# Dune Stack

An original 8-bit camel stacking and betting race for 2 to 9 players, each on their own phone. Bots can fill empty seats.

## Put it on Vercel

1. In Vercel, choose **Add New > Project** and import this repository. The default settings are fine.
2. In the project, open **Storage**, add **Upstash for Redis** from the Marketplace and connect it to the project.
   This sets `KV_REST_API_URL` and `KV_REST_API_TOKEN` (`UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` also work).
3. **Redeploy**, so the site picks up those settings.

Without the database the site loads, but creating a room shows a message asking for it.

## Run it locally

    npm install
    npm run dev

Rooms are kept in memory locally, so no database is needed. `npm test` checks the rules.

## How it works

- `lib/engine.ts`: all the rules, bots and scoring, with no I/O.
- `lib/store.ts`: saves rooms to Redis. Each save checks the version, so simultaneous taps cannot overwrite each other. Rooms expire after 6 hours without a change.
- `app/api/rooms`: the server. It rolls the dice and hides other players' race bets until the race ends.
- `components`: the screens. Each phone asks for updates once a second while the page is visible; those requests also play bot turns and expired timers.
- `tools/make_sprites.py` and `tools/make_faces.py`: draw the camels and the player characters.

Fonts: Press Start 2P and Silkscreen, under the licences in `public/fonts`.
