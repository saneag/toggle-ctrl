FROM node:24-bookworm-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*
RUN npm install --global pnpm@11.24.0
WORKDIR /app

FROM base AS dependencies
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY examples/react-vite/package.json examples/react-vite/package.json
COPY examples/vue-vite/package.json examples/vue-vite/package.json
COPY packages ./packages
RUN HUSKY=0 pnpm install --frozen-lockfile

FROM dependencies AS api-build
COPY turbo.json ./
COPY apps/api ./apps/api
# Prisma config requires a URL during generation; no database is contacted.
RUN DATABASE_URL=postgresql://build:build@localhost/build pnpm exec turbo run build --filter=api
# COPY preserves checkout permissions, which can leave root-owned files at 600.
# Both runtime targets use node and need to read manifests, dependencies, and output.
RUN chmod -R a+rX /app

FROM api-build AS migration
WORKDIR /app/apps/api
USER node
CMD ["pnpm", "exec", "prisma", "migrate", "deploy", "--schema", "prisma"]

FROM api-build AS api
ARG GIT_COMMIT=unknown
ARG BUILT_AT=
ENV NODE_ENV=production PORT=5000 GIT_COMMIT=$GIT_COMMIT BUILT_AT=$BUILT_AT
WORKDIR /app/apps/api
USER node
EXPOSE 5000
CMD ["node", "dist/main.js"]

FROM dependencies AS web-build
COPY apps/web ./apps/web
# The docs page shows the example files from this folder.
COPY examples ./examples
ARG GIT_COMMIT=unknown
ARG BUILT_AT=
ARG VITE_SIGNUP_ENABLED=true
ARG VITE_TERMS_ACCEPTANCE_ENABLED=false
ENV VITE_API_URL=/api VITE_SIGNUP_ENABLED=$VITE_SIGNUP_ENABLED VITE_TERMS_ACCEPTANCE_ENABLED=$VITE_TERMS_ACCEPTANCE_ENABLED GIT_COMMIT=$GIT_COMMIT BUILT_AT=$BUILT_AT
RUN pnpm --filter web build

FROM nginx:stable-alpine AS web
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY deploy/security-headers.conf /etc/nginx/security-headers.conf
COPY --from=web-build /app/apps/web/dist /usr/share/nginx/html
# Public assets can retain restrictive source permissions through Vite's copy.
# nginx workers must be able to read files and traverse their directories.
RUN chmod -R a+rX /usr/share/nginx/html
EXPOSE 80
