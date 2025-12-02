# PEOPLE Magazine Comment Moderation Tool

## 📋 Executive Summary

**Application Name:** Comment Fetcher
**Version:** 1.0.0
**Purpose:** Automated comment analysis and moderation tool for PEOPLE Magazine articles
**Target Audience:** IT Teams, DevOps Engineers, System Administrators

This application scrapes comments from people.com articles, automatically classifies them based on predefined criteria, and generates reports for the content moderation team. It uses headless browser automation to extract comments and provides real-time progress updates via Server-Sent Events (SSE).

---

## 🏗️ System Architecture Overview

**Runtime Environment:** Node.js 20.x
**Deployment Platform:** Google Cloud Platform (App Engine / Cloud Run)
**Containerization:** Docker
**Browser Automation:** Puppeteer with Chromium

What’s in the project (plain English)
-------------------------------------
- `server.js` — The original Node.js server. Starts a web server, opens a browser to fetch comments for each URL you provide, and streams progress back to the web UI.
- `server.optimized.js` — An improved version with browser pooling and better resource handling (recommended for heavier use or Cloud Run).
- `index.html` — The web page UI you open in your browser to enter URLs and view results.
- `public/script.js` — The UI logic. It sends your URLs to the server, receives the streamed results, displays them and provides PDF/CSV export buttons.
- `Dockerfile` — Instructions to build a Docker container that includes Node.js and a lightweight Chromium so the scraping works inside Cloud Run or other containers.
- `package.json` — Lists the software packages required to run the app (Node.js dependencies).
- `server.optimized.js` (copy) — If you want improved performance in production, use this file instead of `server.js`.

Prerequisites (what you need on your computer)
----------------------------------------------
- A Mac or PC with internet access.
- Node.js (runtime that runs this app).
- npm (Node package manager) — comes with Node.js.

Quick choices to install Node.js (macOS)
----------------------------------------
Option A — Homebrew (recommended):
1. If you don’t have Homebrew, install it by pasting this in Terminal:

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

2. Add Homebrew to your shell (if the installer tells you to) and then install Node:

```bash
# Add brew to PATH if needed
echo 'eval "$(/opt/homebrew/bin/brew shellenv)"' >> ~/.zshrc
source ~/.zshrc

# Install Node
brew install node
```

Option B — Official installer (simpler for non-technical users):
1. Visit https://nodejs.org/
2. Download the LTS installer for macOS
3. Run the installer and follow prompts

Verify installation:

```bash
node --version
npm --version
```

Install project dependencies
----------------------------
Open Terminal and run these commands from the project folder (where `package.json` is):

```bash
cd /Users/ichandra/Desktop/comment_fetcher
npm install
# The optimized server uses `p-limit`. If you plan to run server.optimized.js install it too:
npm install p-limit --save
```

If you see an error "command not found: npm" or "node: command not found", you need to finish the Node.js install steps above.

Run the app locally (quick start)
---------------------------------
1. From the project directory run the original server:

```bash
node server.js
```

2. Or run the optimized server (recommended for better performance):

```bash
node server.optimized.js
```

3. Open your browser and go to:

```
http://localhost:8080
```

4. In the page you can paste up to 50 article URLs (one per line) and click "Analyze!"

How it works (simple flow)
--------------------------
- The web page (`index.html`) sends your list of URLs to the server.
- The server opens a headless browser (Chromium) and navigates to each URL.
- It finds the comment section, loads more comments if needed, and collects a few comments per article.
- Each comment is classified using a simple rule-based check (keywords, question marks, People.com domain checks).
- Results stream back to the UI as they are found — you see progress and rows populate.
- You can export warranted URLs as a PDF or CSV.

Key endpoints (what the UI talks to)
------------------------------------
- `GET /` — serves the web UI (open in your browser).
- `GET /progress-comments?urls=<comma-separated-urls>` — server-sent events (SSE) endpoint the UI uses to get streaming progress.
- `POST /export-pdf` — receives a list of warranted URLs and returns a generated PDF.
- `GET /proxy?url=<any-url>` — a simple fetch proxy (used to avoid CORS issues).

Environment variables you can change
------------------------------------
(Useful when running on Cloud Run or other servers)
- `POOL_SIZE` — number of Chromium browser instances to keep ready (recommended: 2 on Cloud Run).
- `MAX_PAGES_PER_BROWSER` — how many pages/tabs to open at once in a given browser (recommended: 2–3).
- `CONCURRENT_SCRAPES` — how many URLs to scrape in parallel (recommended: 2–3 for limited memory).
- `PAGE_TIMEOUT` — navigation timeout in milliseconds (default 30000 = 30s).

Recommended Cloud Run settings (if you deploy)
----------------------------------------------
- Memory: 2Gi
- CPU: 2
- Concurrency: 1 (one request per instance when using browser automation)
- Min instances: 1 (keeps instance warm)
- Max instances: 3–5 (depends on budget)
- Timeout: up to 900s (15 minutes) if you expect long scrapes

Docker & Deployment (high-level)
--------------------------------
The repository contains a `Dockerfile` that installs Chromium and the Node app so it can run in Cloud Run. High-level steps to build and push the image:

```bash
# from project directory
# Build and submit to Google Container Registry
gcloud builds submit --tag gcr.io/<YOUR_PROJECT_ID>/comment_fetcher

# Deploy to Cloud Run
gcloud run deploy comment-fetcher \
  --image gcr.io/<YOUR_PROJECT_ID>/comment_fetcher \
  --platform managed --region <REGION> \
  --allow-unauthenticated --memory 2Gi --cpu 2 \
  --concurrency 1 --min-instances 1 --max-instances 5 --timeout 900s
```

Troubleshooting (common issues & fixes)
--------------------------------------
- "zsh: command not found: node" or "npm: command not found":
  - Node.js is not installed or not on PATH. Install Node (Homebrew or installer) and reopen Terminal.

- "Cannot find module 'p-limit'" or other missing module errors:
  - Run `npm install p-limit` or `npm install` in the project folder to install dependencies.

- High memory usage or crashes locally:
  - Try `server.optimized.js` which uses a browser pool and limits concurrency.
  - Reduce `CONCURRENT_SCRAPES` or `POOL_SIZE` environment variables.

- Puppeteer/Chromium launch errors in Docker/Cloud Run:
  - Make sure the Docker image installs Chromium (see `Dockerfile`).
  - Cloud Run requires `--no-sandbox` flags in some environments; the code/launch args are tuned for that in optimized server.

Security & privacy notes
------------------------
- This app visits public web pages and reads comments visible in the browser — it does not log or transmit user credentials.
- If you provide private or paywalled URLs, the scraper will behave as a browser (may prompt for login or fail).
- Do not use this tool to scrape sites where you lack permission; respect site terms of service.

If you want help
----------------
If you want, I can:
- Walk you step-by-step through installing Node and dependencies on your Mac.
- Add `p-limit` to `package.json` so `npm install` installs it automatically.
- Help you run `server.optimized.js` locally and interpret logs.
- Prepare the exact `gcloud` deploy command for your project ID and service account.

Thank you — you now have everything needed to run and deploy the Comment Fetcher. If you want, I can add a short troubleshooting script or a small GUI walkthrough (screenshots) for non-technical users.
