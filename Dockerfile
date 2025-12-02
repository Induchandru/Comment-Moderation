
# # Use official Node.js LTS image
# FROM node:20-slim

# # Install Puppeteer dependencies + Chromium
# RUN apt-get update && apt-get install -y \
#     gconf-service libasound2 libatk1.0-0 libc6 libcairo2 libcups2 \
#     libdbus-1-3 libexpat1 libfontconfig1 libgcc1 libgconf-2-4 \
#     libgdk-pixbuf2.0-0 libglib2.0-0 libgtk-3-0 libnspr4 libpango1.0-0 \
#     libstdc++6 libx11-6 libx11-xcb1 libxcb1 libxcomposite1 libxcursor1 \
#     libxdamage1 libxext6 libxfixes3 libxi6 libxrandr2 libxrender1 libxss1 \
#     libxtst6 ca-certificates fonts-liberation libnss3 lsb-release xdg-utils wget \
#     chromium \
#     && rm -rf /var/lib/apt/lists/

# # Set working directory
# WORKDIR /app

# # Copy package files and install dependencies
# COPY package*.json ./
# RUN npm install --production

# # Copy the rest of the project
# COPY . .

# # Copy requirements.txt (for reference/documentation)
# COPY requirements.txt ./

# # Tell Puppeteer to use system Chromium
# ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
# ENV PORT=8080

# # Expose the port
# EXPOSE 8080

# # Start the app
# CMD ["npm", "start"]






# syntax=docker/dockerfile:1.6

# -----------------------------
# 1) Base image
# -----------------------------
FROM node:20-slim AS base

ENV NODE_ENV=production
WORKDIR /app

# -----------------------------
# 2) System dependencies for Chromium
# -----------------------------
RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium \
    ca-certificates \
    fonts-liberation \
    libasound2 \
    libatk1.0-0 \
    libatk-bridge2.0-0 \
    libcups2 \
    libdbus-1-3 \
    libdrm2 \
    libgbm1 \
    libgtk-3-0 \
    libnss3 \
    libx11-6 \
    libxcomposite1 \
    libxdamage1 \
    libxext6 \
    libxfixes3 \
    libxrandr2 \
    libxshmfence1 \
    libxss1 \
    libxtst6 \
    && rm -rf /var/lib/apt/lists/*

# -----------------------------
# 3) Copy package files
# -----------------------------
COPY package.json package-lock.json* ./

# -----------------------------
# 4) Install production dependencies
# -----------------------------
RUN --mount=type=cache,target=/root/.npm \
    npm ci --omit=dev --no-audit --no-fund

# -----------------------------
# 5) Copy app source code
# -----------------------------
COPY . .

# -----------------------------
# 6) Puppeteer executable path
# -----------------------------
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

# -----------------------------
# 7) Cloud Run port
# -----------------------------
ENV PORT=8080
EXPOSE 8080

# -----------------------------
# 8) Default command
# -----------------------------
CMD ["node", "server.js"]

