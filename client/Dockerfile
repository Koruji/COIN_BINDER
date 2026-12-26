FROM node:26-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG EXPO_PUBLIC_API_URL
RUN test -n "$EXPO_PUBLIC_API_URL" && npx expo export --platform web

FROM caddy:2
ARG EXPO_PUBLIC_API_URL
ENV API_URL=$EXPO_PUBLIC_API_URL
ENV CSP_HEADER=Content-Security-Policy
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
EXPOSE 80
