#!/bin/sh
# Starts every Vouch service in the background, logs in .run/<name>.log. Stop with: scripts/dev.sh stop
cd "$(dirname "$0")/.." || exit 1
mkdir -p .run
if [ "$1" = "stop" ]; then
  for f in .run/*.pid; do [ -f "$f" ] && kill "$(cat "$f")" 2>/dev/null; rm -f "$f"; done
  exit 0
fi
for app in facilitator issuer merchant shopify; do
  npm run start -w "@vouch/$app" > ".run/$app.log" 2>&1 &
  echo $! > ".run/$app.pid"
done
npm run dev -w @vouch/web > .run/web.log 2>&1 &
echo $! > .run/web.pid
echo "facilitator :4020  merchant :4021  issuer :4022  shopify :4023  web :3000 (logs in .run/)"
