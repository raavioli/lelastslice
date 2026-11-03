# Build context: repo root. Migrations are embedded at compile time
# (sqlx::migrate!) and queries are runtime sqlx::query, so no database
# is needed to build.
FROM rust:1.99-slim-trixie AS build
WORKDIR /src
COPY Cargo.toml Cargo.lock ./
COPY server ./server
RUN cargo build --release -p lelastslice-server --locked

FROM debian:trixie-slim
RUN useradd --system --uid 10001 --no-create-home app
COPY --from=build /src/target/release/lelastslice-server /usr/local/bin/lelastslice-server
COPY courses /courses
ENV COURSES_DIR=/courses \
    BIND_ADDR=0.0.0.0:8080
USER app
EXPOSE 8080
CMD ["lelastslice-server"]
