# Docket

A team to-do app: separate Fixes and Features lists, majority-vote on feature ideas, claim and finish work,
a swipe-to-claim Find deck, chat, light and dark mode. One shared team, live on every device:

| Where | What |
| --- | --- |
| Web / PC / any phone browser | the site served by the Cloudflare Worker (`server/`); "Add to Home Screen" installs it |
| iPhone | `Docket.ipa`, unsigned (sign it with AltStore, Sideloadly or similar) |
| Android | `Docket.apk` (allow installs from unknown sources) |
| Discord | the Cinnamatica bot's `/todo` list is the same list as the app's Fixes |

Everything lives on the server, so devices always agree. A phone that is offline keeps working and sends its changes
when it reconnects. Teams are joined with an 8 character code (profile, Team code).

## How it is built

- `web/Main.dc.html` is the design source, `web/runtime.js` a small renderer for its template format.
- `server/` is the Cloudflare Worker (Durable Object per team). `server/src/ops.js` holds the rules (add, claim, vote...)
  and is shared: the server applies them, and the page inlines the same file to show changes before the server confirms.
  See `server/README.md` for deploying and linking the bot.
- `tools/build_web.py web` builds the site into `server/public/` (commit the result);
  `tools/build_web.py app <server address>` builds the page the phone apps carry.
- `Docket/Sources` is a tiny UIKit app with one full-screen web view. `project.yml` is the XcodeGen description.
- `android/` is a tiny WebView app. Both phone apps carry their own copy of the page and talk to the server.
- `.github/workflows/docket-ios.yml` and `docket-android.yml` build the unsigned IPA and the APK, test them in a
  simulator / emulator, and attach them to a release.

## Installing

The IPA is **unsigned**. Sign it with your own Apple ID using AltStore, Sideloadly, TrollStore or similar.
The APK is signed with a throwaway debug key: to update, uninstall the old one first (nothing is lost, the team is on the server).

