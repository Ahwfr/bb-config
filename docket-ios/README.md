# Docket for iOS

A team to-do app: separate Fixes and Features lists, majority-vote on feature ideas, claim and finish work,
a swipe-to-claim Find deck, chat, light and dark mode. The app starts empty. Everything you add is saved on this
device only; there is no server yet, so it is a one-person app for now (a feature you suggest needs one vote, yours).
Sharing a list with real teammates needs a backend.

## How it is built

- `web/Main.dc.html` is the design source, `web/runtime.js` a small renderer for its template format.
- `tools/build_web.py` combines them into `Docket/Web/index.html` (the page the app shows).
- `Docket/Sources` is a tiny UIKit app with one full-screen web view. `project.yml` is the XcodeGen description.
- `.github/workflows/build-ipa.yml` builds on a macOS runner with code signing off and attaches `Docket.ipa`
  to a release and to the run as an artifact.

## Installing

The IPA is **unsigned**. Sign it with your own Apple ID using AltStore, Sideloadly, TrollStore or similar.
