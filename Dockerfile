FROM node:22-slim

# Install g++ for compiling C++ notebooks (C++17 / C++20 / C++23)
RUN apt-get update && apt-get install -y --no-install-recommends \
    g++ \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install dependencies and build frontend
COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Remove dev dependencies not needed at runtime
RUN npm prune --omit=dev

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

CMD ["node", "server/index.js"]
