FROM rust:1-slim-trixie AS build
WORKDIR /app
COPY Cargo.toml Cargo.lock ./
COPY migrations ./migrations
COPY src ./src
RUN cargo build --release --locked

FROM debian:trixie-slim
RUN useradd --system --no-create-home app
COPY --from=build /app/target/release/coin_binder_rust /usr/local/bin/coin_binder_rust
USER app
EXPOSE 3000
CMD ["coin_binder_rust"]
