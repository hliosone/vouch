# One image for every Vouch service. Railway sets APP (facilitator, issuer, merchant, shopify, web) per service.
FROM node:22-slim
WORKDIR /app
COPY . .
RUN npm ci
ARG APP
ARG NEXT_PUBLIC_ISSUER_URL
ARG NEXT_PUBLIC_FACILITATOR_URL
ARG NEXT_PUBLIC_VOUCH_REGISTRY
ARG NEXT_PUBLIC_AGENT_FACTORY
ARG NEXT_PUBLIC_AGENT_FACTORY_V2
ARG NEXT_PUBLIC_MERCHANT_ADDRESS
# Next inlines NEXT_PUBLIC_* at build time, so only the web image is built here.
RUN if [ "$APP" = "web" ]; then npm run build -w @vouch/web; fi
ENV APP=$APP
CMD ["sh", "-c", "npm run start -w @vouch/$APP"]
