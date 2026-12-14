# ============================================================
# Dockerfile du backend CloudOps Manager (NestJS + Prisma 7)
# Étape 1 (build)  : installe tout, génère Prisma, compile TypeScript
# Étape 2 (runner) : image légère avec seulement le code compilé
# ============================================================

# ---------- Étape 1 : build ----------
FROM node:22-slim AS build

# OpenSSL est nécessaire aux moteurs Prisma
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Installer les dépendances (copier d'abord package*.json pour profiter du cache)
COPY package*.json ./
RUN npm ci

# Copier le code puis générer le client Prisma et compiler
COPY . .
# URL factice : prisma generate lit la config mais ne se connecte pas à la base
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" \
  npx prisma generate --config prisma7.config.ts
RUN npm run build


# ---------- Étape 2 : runner ----------
FROM node:22-slim AS runner

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

# tsx sert seulement à lancer le seed (prisma/seed.ts)
RUN npm install -g tsx@4.23.15

ENV NODE_ENV=production
WORKDIR /app
RUN chown node:node /app

# Ne pas lancer l'application en root
USER node

# Dépendances de production seulement (le CLI prisma est inclus
# car c'est une dépendance de @prisma/client)
COPY --chown=node:node package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Code compilé + fichiers Prisma (schéma, migrations, seed, config)
COPY --chown=node:node --from=build /app/dist ./dist
COPY --chown=node:node prisma ./prisma
COPY --chown=node:node prisma7.config.ts ./
# Client Prisma en TypeScript : utilisé seulement par le seed
COPY --chown=node:node --from=build /app/src/generated ./src/generated

EXPOSE 3001

# Au démarrage : appliquer les migrations, puis lancer l'API
CMD ["sh", "-c", "npx prisma migrate deploy --config prisma7.config.ts && node dist/main"]