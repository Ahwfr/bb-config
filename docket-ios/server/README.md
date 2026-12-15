# Docket team server (Cloudflare)

One Cloudflare Worker with two jobs:

- serves the Docket web app (`public/`, built by `python tools/build_web.py web`), which also installs as an app on a PC, iPhone or Android phone;
- keeps each team's list and chat in one Durable Object and pushes every change live to every device (WebSocket).

Everything the apps show comes from here, so iPhone, Android, web and the Discord bot always agree.

## Deploy

Double click `Deploy Docket.cmd` (needs Node.js). The first run opens a browser tab to sign in to Cloudflare.
Or by hand: `npm install`, `npx wrangler deploy`.

The address is `https://docket.<your subdomain>.workers.dev`. If you change the Worker name in `wrangler.toml`, set the
repository variable `DOCKET_SERVER` on GitHub to the new address and rebuild the phone apps.

## Teams

- Someone taps **Create a team** and gets an 8 character code (Profile, then Team code).
- Everyone else taps **Join** and types the code. Joining from a second device? Pick your own name on "Who are you?".
- Free plan is enough: one Durable Object per team, idle ones cost nothing.

## Link the Discord bot

1. In this folder run `npx wrangler secret put BRIDGE_KEY` (or answer Y in the deploy file) and type a long random text.
2. In the bot folder run `Connect to Docket.cmd`: it asks for the Docket address, the team code and that same key, then deploys the bot.
3. The bot's fix list (the old one is copied over once) now lives in the team, so `/todo` and the app show the same items.
   Feature ideas and votes stay in the app. Items made in the app land in the bot's "Inbox - sort later" group.

## Changing the app

The page is built from `web/Main.dc.html`. After editing it run `python tools/build_web.py web` and commit `public/`.

## Local test

`npx wrangler dev --local`, then open http://127.0.0.1:8787 in two browsers.

## What the server never does

It does not store passwords (there are none), emails or phone numbers. A device proves who it is with a random token it
got when it joined; the code alone lets someone join as a new member, so share it only with your team.

## Files, pictures and videos

Uploads (any type, any size: files over 32 MiB go up in pieces) are kept in an R2 bucket named `docket-media` (the deploy script creates it; R2 gives 10 GB free).
A team may store `MEDIA_CAP_MB` (9000 in `wrangler.toml`). When it is full the oldest files are deleted first, except files a member
marked important with the pin. Messages and posts are never deleted for space: only the file goes, and its card says "Removed to free space". Pictures and videos open in the app; everything
else downloads (the server always sends it as an attachment, never as a page).

## Limits that keep it free

R2's free plan gives 10 GB, 1 million uploads and 10 million downloads a month. A counter for the whole server (`src/quota.js`)
stops the app at 9 GB, 900 000 uploads and 9 000 000 downloads a month, across all teams. At the limit the app says so
and refuses more; nothing is billed. The numbers are in `wrangler.toml` (`GLOBAL_CAP_MB`, `CLASS_A_CAP`, `CLASS_B_CAP`).
Deleting files is free and is never counted.
