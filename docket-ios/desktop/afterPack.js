// Linux: Ubuntu 24.04 and Linux Mint 22 refuse Electron's sandbox helper, and the check runs before any app code,
// so the app's own binary is renamed and a small script starts it with --no-sandbox. The window only ever shows our own site.
const fs = require('fs');
const path = require('path');
exports.default = async function (ctx) {
  if (ctx.electronPlatformName !== 'linux') return;
  const exe = ctx.packager.executableName;
  const dir = ctx.appOutDir;
  const real = path.join(dir, exe);
  fs.renameSync(real, real + '.bin');
  fs.writeFileSync(real, '#!/bin/sh\nHERE="$(dirname "$(readlink -f "$0")")"\nexec "$HERE/' + exe + '.bin" --no-sandbox "$@"\n', { mode: 0o755 });
  fs.chmodSync(real, 0o755);
};
