# pnpm + node 24, as in package.json (packageManager, engines).
#
# The Next.js build runs once, natively on the build machine (no QEMU for arm64);
# node_modules for the image are installed separately for each target platform,
# since some dependencies ship native binaries (sharp, keccak, bufferutil, ...).

# ---------- build: install + next build on the build platform ----------
FROM --platform=$BUILDPLATFORM node:24-alpine AS builder
WORKDIR /app

# toolchain for native modules without prebuilt binaries
RUN apk add --no-cache python3 make g++ libc6-compat
RUN npm install -g pnpm@10.18.0

# husky's `prepare` script needs .git, which the image does not have
ENV HUSKY=0 NEXT_TELEMETRY_DISABLED=1

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY patches ./patches
# The pi-ui design package is vendored as a local path: it must be in place before pnpm install.
COPY vendor/pi-ui ./vendor/pi-ui
RUN pnpm install --frozen-lockfile

COPY . .

# Public build-time settings, inlined into the bundle by next build.
# Analytics (NEXT_PUBLIC_AMPLITUDE_API_KEY, NEXT_PUBLIC_MIXPANEL) stay unset.
ENV NODE_ENV=production \
    NEXT_PUBLIC_ENV=prod \
    NEXT_PUBLIC_ENABLE_GOVERNANCE=true \
    NEXT_PUBLIC_ENABLE_STAKING=true \
    NEXT_PUBLIC_GOVERNANCE_CACHE_URL=https://governance-cache-api.aave.com/graphql \
    NEXT_PUBLIC_ENABLE_GASLESS_VOTING=false \
    NEXT_PUBLIC_API_BASEURL=https://aave-api-v2.aave.com \
    NEXT_PUBLIC_TRANSAK_APP_URL=https://global.transak.com \
    NEXT_PUBLIC_TRANSAK_API_URL=https://api.transak.com \
    NEXT_PUBLIC_TRANSAK_API_KEY=799087ea-c2be-44b8-a0fe-56d96b37ee3c \
    NEXT_PUBLIC_FIAT_ON_RAMP=false \
    NEXT_PUBLIC_IS_CYPRESS_ENABLED=false \
    NEXT_PUBLIC_PRIVATE_RPC_ENABLED=false

RUN pnpm build

# ---------- node_modules for the target platform ----------
FROM node:24-alpine AS deps
WORKDIR /app

RUN apk add --no-cache python3 make g++ libc6-compat
RUN npm install -g pnpm@10.18.0
ENV HUSKY=0

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY patches ./patches
COPY vendor/pi-ui ./vendor/pi-ui
# dev dependencies too: `next start` loads next.config.js, which requires @next/bundle-analyzer
RUN pnpm install --frozen-lockfile --prod=false

# ---------- runner ----------
FROM node:24-alpine AS runner
WORKDIR /app

RUN apk add --no-cache libc6-compat
# next start loads next.config.js, which picks pageExtensions from these two flags
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 \
    NEXT_PUBLIC_ENABLE_GOVERNANCE=true \
    NEXT_PUBLIC_ENABLE_STAKING=true

COPY --from=deps    /app/node_modules    ./node_modules
COPY --from=builder /app/package.json    ./package.json
COPY --from=builder /app/next.config.js  ./next.config.js
COPY --from=builder /app/public          ./public
COPY --from=builder /app/.next           ./.next

EXPOSE 3000
CMD ["node_modules/.bin/next", "start"]
