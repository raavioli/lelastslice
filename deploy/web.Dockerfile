# Build context: repo root.
FROM node:26-slim AS build
RUN npm install -g pnpm@11.21.0
WORKDIR /src
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/package.json
RUN pnpm install --frozen-lockfile
COPY apps/web apps/web
RUN pnpm --filter @lelastslice/web build

FROM nginx:alpine
COPY deploy/nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /src/apps/web/dist /usr/share/nginx/html
EXPOSE 80
