FROM node:22-bookworm-slim

WORKDIR /app

# better-sqlite3 ships prebuilt binaries for common platforms; build tools are a
# safe fallback if a native rebuild is needed.
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

COPY package.json ./
RUN npm install --omit=dev

COPY src ./src

ENV PORT=8080
ENV DB_PATH=/data/budget.db
EXPOSE 8080

CMD ["node", "src/index.js"]
