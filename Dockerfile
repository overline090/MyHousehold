# syntax=docker/dockerfile:1

# ── Interface web ──────────────────────────────────────────────────────
# Construite à part : elle n'a besoin ni de PostgreSQL, ni des modules
# natifs du serveur.
FROM node:22-bookworm-slim AS web
WORKDIR /app/web
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

# ── Étape de construction ──────────────────────────────────────────────
FROM node:22-bookworm-slim AS build
WORKDIR /app

# argon2 est un module natif : il faut une chaîne de compilation ici,
# mais pas dans l'image finale.
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ openssl \
 && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci

COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npx prisma generate

COPY tsconfig*.json nest-cli.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

# ── Le client Docker et Compose, pour la mise à jour du serveur ──────────
FROM docker:27-cli AS docker-cli

# ── Image d'exécution ──────────────────────────────────────────────────
FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production

LABEL org.opencontainers.image.source="https://github.com/overline090/MyHousehold" \
      org.opencontainers.image.description="MyHousehold, le serveur du foyer" \
      org.opencontainers.image.licenses="PolyForm-Noncommercial-1.0.0"

RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates curl jq gzip tzdata \
 && rm -rf /var/lib/apt/lists/*

# Le serveur se met à jour lui-même : l'outil de mise à jour et ce qu'il
# lui faut pour piloter Docker (utilisé seulement si le socket est monté).
COPY --from=docker-cli /usr/local/bin/docker /usr/local/bin/docker
COPY --from=docker-cli /usr/local/libexec/docker/cli-plugins/docker-compose /usr/local/libexec/docker/cli-plugins/docker-compose
COPY deploy/maj/myhousehold-maj /usr/local/bin/myhousehold-maj
COPY deploy/entrypoint.sh /usr/local/bin/myhousehold-entrypoint

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/prisma.config.ts ./
COPY --from=build /app/package.json ./
# Servie en statique. Absente, le serveur démarre quand même et ne sert
# que l'API.
COPY --from=web /app/web-dist ./web-dist

# Le dossier de données appartient au serveur : un volume neuf monté ici
# en hérite, et le serveur peut y écrire certificat, photos et images.
RUN mkdir -p /data && chown node:node /data

# Le point d'entrée démarre en root, lance l'outil de mise à jour si le
# conteneur a accès à Docker, puis le serveur en utilisateur node : une
# faille d'exécution de code dans le serveur ne donne pas la main sur
# Docker.
ENTRYPOINT ["myhousehold-entrypoint"]

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Les migrations avant chaque démarrage (dans le point d'entrée, faute
# d'autre commande) : une nouvelle image ne demande aucune étape à la main.
