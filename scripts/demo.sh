#!/bin/sh
# Replays the demo scenes from the terminal, for the video. Services must run (scripts/dev.sh).
# Needs the bundles from `npm run setup -w @vouch/agent` and a few USDC on AGENT.
cd "$(dirname "$0")/.." || exit 1
MERCHANT=${MERCHANT_URL:-http://localhost:4021}
SHOP=${SHOP_URL:-http://localhost:4023}
WINE=${WINE_VARIANT:?set WINE_VARIANT to the wine variant id from GET $SHOP/products}
CARD=${CARD_VARIANT:?set CARD_VARIANT to the postcard variant id}
pay() { npm run -s pay -w @vouch/agent -- "$@"; }
step() { printf '\n== %s\n' "$1"; [ -n "$PAUSE" ] && read -r _; }

step "1. Agent pays 5 USDC for an API that requires region EU"; pay "$MERCHANT/api/brief"
step "2. Agent tries 20 USDC, the policy caps a payment at 10"; pay "$MERCHANT/api/report"
step "3. Agent without the over18 delegation buys 18+ wine"; pay "$SHOP/x402/buy?variant=$WINE" --as AGENT_NODELEG
step "4. Delegated agent buys the same wine, Shopify order marked paid"; pay "$SHOP/x402/buy?variant=$WINE"
step "5. Human revokes the agent"; npm run -s setup -w @vouch/agent -- revoke AGENT
step "6. Revoked agent tries to buy a postcard"; pay "$SHOP/x402/buy?variant=$CARD"
step "7. Agent skips the facilitator and calls USDC directly"; npm run -s bypass -w @vouch/agent -- 1 --send
step "8. Human restores the agent"; npm run -s setup -w @vouch/agent -- restore AGENT
