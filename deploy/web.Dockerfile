# Build context: repo root.
FROM node:26-slim AS build
RUN npm install -g pnpm@11.21.0
WORKDIR /src
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/package.json
# The web app reads the course format's types (apps/web/src/episode).
COPY packages/course-format/package.json packages/course-format/package.json
RUN pnpm install --frozen-lockfile
COPY packages/course-format packages/course-format
COPY apps/web apps/web
# The comment card's address (docs/specs/product-page.md): a build value, empty unless the pipeline gives one.
ARG VITE_FEEDBACK_ADDRESS
ENV VITE_FEEDBACK_ADDRESS=$VITE_FEEDBACK_ADDRESS
RUN pnpm --filter @lelastslice/web build

FROM nginx:alpine
COPY deploy/nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /src/apps/web/dist /usr/share/nginx/html
EXPOSE 80
