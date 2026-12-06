# syntax=docker/dockerfile:1

# ── Interface web ──────────────────────────────────────────────────────
# Construite à part : elle n'a besoin ni de PostgreSQL, ni des modules
# natifs du serveur. Ce ne sont que des fichiers statiques : construite
# une fois, sur la machine qui construit, quelle que soit l'architecture
# visée.
FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS web
WORKDIR /app/web
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

# ── Les dépendances, sans le numéro de version ─────────────────────────
# Changer de version ne change que le champ « version » de package.json
# et de package-lock.json. Mis à 0.0.0 ici, ils ne font plus repartir de
# zéro l'installation des dépendances, la plus longue des étapes.
FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS manifestes
WORKDIR /m
COPY package.json package-lock.json ./
RUN node <<'JS'
const fs = require('fs');
for (const f of ['package.json', 'package-lock.json']) {
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  j.version = '0.0.0';
  if (j.packages && j.packages['']) j.packages[''].version = '0.0.0';
  fs.writeFileSync(f, JSON.stringify(j, null, 2) + '\n');
}
JS

# ── Étape de construction ──────────────────────────────────────────────
FROM node:22-bookworm-slim AS build
WORKDIR /app

# argon2 est un module natif : il faut une chaîne de compilation ici,
# mais pas dans l'image finale.
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ openssl \
 && rm -rf /var/lib/apt/lists/*

COPY --from=manifestes /m/ ./
RUN npm ci

COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npx prisma generate

COPY tsconfig*.json nest-cli.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev
# Le vrai package.json, celui qui porte la version : le serveur la lit.
COPY package.json ./

# ── Ce qui est installé : l'image, et l'archive de l'installation classique
FROM scratch AS app
COPY --from=build /app/node_modules /app/node_modules
COPY --from=build /app/dist /app/dist
COPY --from=build /app/prisma /app/prisma
COPY --from=build /app/prisma.config.ts /app/package.json /app/
# Servie en statique. Absente, le serveur démarre quand même et ne sert
# que l'API.
COPY --from=web /app/web-dist /app/web-dist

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

COPY --from=app /app /app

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
