# PEOPLE Magazine Comment Moderation Tool - IT Deployment Guide

## 📋 Executive Summary

**Application Name:** Comment Fetcher  
**Version:** 1.0.0  
**Purpose:** Automated comment analysis and moderation tool for PEOPLE Magazine articles  
**Target Audience:** IT Teams, DevOps Engineers, System Administrators

This application scrapes comments from people.com articles, automatically classifies them based on predefined criteria, and generates reports for the content moderation team.

---

## 🏗️ System Architecture

**Runtime Environment:** Node.js 20.x  
**Deployment Platform:** Google Cloud Platform (App Engine / Cloud Run)  
**Containerization:** Docker  
**Browser Automation:** Puppeteer with Chromium  
**Web Framework:** Express.js 5.1.0

---

## 📦 Technology Stack & Versions

### **Core Dependencies**

| Package | Version | Purpose | Critical |
|---------|---------|---------|----------|
| **express** | 5.1.0 | Web server framework | ✅ Yes |
| **puppeteer** | 24.18.0 | Headless browser automation | ✅ Yes |
| **pdfkit** | 0.17.2 | PDF report generation | ✅ Yes |
| **cors** | 2.8.5 | Cross-Origin Resource Sharing | ✅ Yes |
| **node-fetch** | 2.7.0 | HTTP client for proxy | ✅ Yes |
| **p-limit** | 3.1.0* | Concurrency control | ⚠️ Optional** |

*Required only if using `server.optimized.js`  
**Currently NOT installed - only needed for optimized version

### **System Requirements**

**Minimum (Development):**
- Node.js: 20.x
- RAM: 1GB
- CPU: 1 core
- Disk: 500MB

**Recommended (Production):**
- Node.js: 20.x
- RAM: 2GB+
- CPU: 2 cores
- Disk: 1GB
- Network: Stable internet connection

---

## 📁 Project Structure

```
comment_fetcher/
├── server.js              # ⭐ PRODUCTION SERVER (Currently Active)
├── server.optimized.js    # 🚀 High-Performance Alternative (NOT in use)
├── index.html             # 🎨 Frontend User Interface
├── public/
│   └── script.js          # 💻 Client-side JavaScript
├── package.json           # 📦 Dependencies & Scripts
├── package-lock.json      # 🔒 Dependency Lock File
├── Dockerfile             # 🐳 Container Configuration
├── app.yaml               # ☁️ Google Cloud App Engine Config
├── requirements.txt       # 📋 Dependency Reference
└── README.md              # 📖 User Documentation
```

---

## 🔍 File Explanations for IT Teams

### **1. server.js** ⭐ (CURRENT PRODUCTION FILE)

**Status:** ✅ **ACTIVE IN PRODUCTION**

**Purpose:** Main backend application server that handles all server-side operations.

**Processing Model:** Sequential (processes one URL at a time)

**Key Features:**
- Express.js web server listening on port 8080
- Puppeteer-based web scraping with headless Chromium
- Server-Sent Events (SSE) for real-time progress updates
- Automated comment classification engine
- PDF export functionality with PDFKit
- CORS proxy for handling cross-origin requests

**API Endpoints:**
```
GET  /                              - Serves frontend UI (index.html)
GET  /progress-comments?urls=<urls> - SSE streaming endpoint for scraping
POST /export-pdf                    - PDF report generation
GET  /proxy?url=<url>               - CORS proxy for external requests
```

**Performance Metrics:**
- Processing Time: ~20-30 seconds per URL
- Batch of 50 URLs: ~10-15 minutes
- Memory Usage: 500MB-1GB
- Concurrent Requests: 1 (sequential processing)

**Why This File:**
- Stable and production-ready
- Simpler architecture, easier to debug
- Lower resource requirements
- Recommended for batches < 20 URLs

**Startup Command:**
```bash
node server.js
# or
npm start
```

---


### **2. index.html** 🎨

**Purpose:** Frontend user interface

**Technology:** Vanilla HTML/CSS/JavaScript (no framework dependencies)

**Features:**
- URL input textarea (supports up to 50 URLs)
- Real-time progress bar with percentage
- Results table with classification display
- Export buttons (PDF and CSV)
- Responsive design for desktop/tablet

**Served By:** Express static file serving at `GET /`

---

### **3. public/script.js** 💻

**Purpose:** Client-side application logic

**Key Responsibilities:**
- Form validation and URL parsing
- SSE (Server-Sent Events) connection management
- Real-time UI updates during scraping
- CSV export generation (client-side)
- PDF download handling (server-side)
- Error message display

**Dependencies:** None (vanilla JavaScript)

---

### **4. Dockerfile** 🐳

**Purpose:** Container image definition for deployment

**Base Image:** `node:20-slim` (Debian-based)

**Key Configurations:**
```dockerfile
# Install Chromium and dependencies
RUN apt-get install chromium ca-certificates fonts-liberation...

# Install production dependencies only
RUN npm ci --omit=dev

# Configure Puppeteer to use system Chromium
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

# Port configuration
ENV PORT=8080
EXPOSE 8080

# Startup command
CMD ["node", "server.js"]  # ⚠️ Currently uses server.js
```

**Build Command:**
```bash
docker build -t comment-fetcher .
```

**Run Command:**
```bash
docker run -p 8080:8080 comment-fetcher
```

---

### **5. app.yaml** ☁️

**Purpose:** Google Cloud App Engine deployment configuration

**Current Configuration:**
```yaml
runtime: nodejs20
instance_class: F4          # 1GB RAM, 2.4GHz CPU
automatic_scaling:
  min_instances: 0          # Scale to zero when idle (cost optimization)
  max_instances: 3          # Maximum 3 instances under load
```

**Why F4 Instance Class:**
- Puppeteer requires significant memory for browser instances
- F4 provides 1GB RAM (minimum for stable operation)
- Consider F4_1G or higher for optimized version

**Deployment Command:**
```bash
gcloud app deploy
```

---

### **6. package.json** 📦

**Purpose:** Node.js project configuration and dependency management

**Current Configuration:**
```json
{
  "name": "comment_fetcher",
  "version": "1.0.0",
  "main": "server.js",
  "scripts": {
    "start": "node server.js"
  },
  "dependencies": {
    "cors": "^2.8.5",
    "express": "^5.1.0",
    "node-fetch": "^2.7.0",
    "pdfkit": "^0.17.2",
    "puppeteer": "^24.18.0"
  }
}
```

**Note:** `p-limit` is NOT currently installed (only needed for server.optimized.js)

---

## 🚀 Deployment Instructions

### **Local Development**

1. **Install Dependencies:**
```bash
cd /path/to/comment_fetcher
npm install
```

2. **Start Server:**
```bash
npm start
# or
node server.js
```

3. **Access Application:**
```
http://localhost:8080
```

### **Docker Deployment**

1. **Build Image:**
```bash
docker build -t comment-fetcher:1.0.0 .
```

2. **Run Container:**
```bash
docker run -d \
  -p 8080:8080 \
  --name comment-fetcher \
  comment-fetcher:1.0.0
```

3. **View Logs:**
```bash
docker logs -f comment-fetcher
```

4. **Stop Container:**
```bash
docker stop comment-fetcher
docker rm comment-fetcher
```

### **Google Cloud App Engine**

1. **Authenticate:**
```bash
gcloud auth login
gcloud config set project YOUR_PROJECT_ID
```

2. **Deploy:**
```bash
gcloud app deploy
```

3. **View Application:**
```bash
gcloud app browse
```

4. **View Logs:**
```bash
gcloud app logs tail -s default
```

### **Google Cloud Run (Alternative)**

1. **Build and Push Image:**
```bash
gcloud builds submit --tag gcr.io/YOUR_PROJECT_ID/comment-fetcher
```

2. **Deploy to Cloud Run:**
```bash
gcloud run deploy comment-fetcher \
  --image gcr.io/YOUR_PROJECT_ID/comment-fetcher \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 2Gi \
  --cpu 2 \
  --concurrency 1 \
  --min-instances 1 \
  --max-instances 5 \
  --timeout 900s
```

**Recommended Cloud Run Settings:**
- Memory: 2Gi (minimum for Puppeteer)
- CPU: 2
- Concurrency: 1 (browser automation is resource-intensive)
- Min Instances: 1 (keeps instance warm, reduces cold starts)
- Max Instances: 3-5 (based on budget)
- Timeout: 900s (15 minutes for large batches)

---

## 🔧 Configuration & Environment Variables

### **Default Configuration (server.js)**

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | 8080 | Server listening port |
| `NODE_ENV` | production | Environment mode |

### **Optimized Configuration (server.optimized.js)**

| Variable | Default | Description | Recommended |
|----------|---------|-------------|-------------|
| `POOL_SIZE` | 3 | Browser instances in pool | 2-3 |
| `MAX_PAGES_PER_BROWSER` | 5 | Max pages per browser | 3-5 |
| `CONCURRENT_SCRAPES` | 5 | Parallel scrape limit | 3-5 |
| `PAGE_TIMEOUT` | 30000 | Page load timeout (ms) | 30000-45000 |

**Setting Environment Variables:**

**Local:**
```bash
export PORT=8080
export POOL_SIZE=3
node server.optimized.js
```

**Docker:**
```bash
docker run -e PORT=8080 -e POOL_SIZE=3 comment-fetcher
```

**Google Cloud:**
```bash
gcloud app deploy --set-env-vars="POOL_SIZE=3,CONCURRENT_SCRAPES=5"
```

---

## 📊 Comment Classification Logic

Comments are automatically classified as **"Does Warrant"** if they contain:

**Keywords:**
- recommend, spam, error, mistake, typo
- help, guide, support
- stupid, rethink, throw
- fake botox

**Patterns:**
- Questions (ends with `?`)
- Mentions of "@people"
- Contains "people.com" domain
- Contains word "people" (standalone)
- Specific phrases: "what are the", "which product", "can you suggest"
- "release the epstein files"

**All other comments** are classified as **"Does Not Warrant"**.

**Implementation:** See `classifyComment()` function in server.js (lines 20-50)

---

## 🐛 Troubleshooting Guide

### **Common Issues**

#### **1. Puppeteer Fails to Launch**

**Symptoms:**
```
Error: Failed to launch the browser process
```

**Solutions:**
- Ensure Chromium is installed: `which chromium` or `which google-chrome`
- Verify `--no-sandbox` flag is present in launch args
- Check memory availability (min 1GB free)
- In Docker: Ensure Dockerfile installs Chromium dependencies

**Fix for Docker:**
```dockerfile
RUN apt-get update && apt-get install -y chromium
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
```

#### **2. Timeout Errors**

**Symptoms:**
```
TimeoutError: Navigation timeout of 15000 ms exceeded
```

**Solutions:**
- Increase timeout in server.js (line 63): `timeout: 30000`
- Check network connectivity to people.com
- Verify target URLs are accessible
- Consider using server.optimized.js with configurable timeouts

#### **3. Memory Issues / Crashes**

**Symptoms:**
```
FATAL ERROR: Reached heap limit
```

**Solutions:**
- Increase instance memory (F4 → F4_1G or higher)
- Use server.optimized.js with browser pooling
- Reduce `CONCURRENT_SCRAPES` value
- Monitor memory usage: `docker stats` or GCP metrics

#### **4. Port Already in Use**

**Symptoms:**
```
Error: listen EADDRINUSE: address already in use :::8080
```

**Solutions:**
```bash
# Find process using port 8080
lsof -i :8080

# Kill the process
kill -9 <PID>

# Or use different port
export PORT=3000
node server.js
```

#### **5. Module Not Found Errors**

**Symptoms:**
```
Error: Cannot find module 'express'
Error: Cannot find module 'p-limit'
```

**Solutions:**
```bash
# Reinstall all dependencies
rm -rf node_modules package-lock.json
npm install

# For p-limit (if using optimized version)
npm install p-limit
```

#### **6. Character Encoding Issues**

**Known Issue:** Line 174 in server.js has corrupted warning emoji

**Fix:**
```javascript
// Current (corrupted):
console.log("âš ï¸ Could not click 'Show older replies':", err.message);

// Should be:
console.log("⚠️ Could not click 'Show older replies':", err.message);
```

---

## 🔒 Security Considerations

### **1. Puppeteer Security**
- Runs in headless mode (no GUI)
- Uses `--no-sandbox` flag (required for Docker, potential security risk)
- Isolated browser contexts per scrape
- No credential storage or transmission

### **2. Input Validation**
- URL validation on client-side
- Maximum 50 URLs per request (prevents abuse)
- Server-side input sanitization recommended

### **3. CORS Configuration**
- CORS enabled for all origins (development convenience)
- **Production Recommendation:** Restrict to specific domains
```javascript
app.use(cors({
  origin: 'https://your-domain.com'
}));
```

### **4. Rate Limiting**
- **Current:** No rate limiting implemented
- **Recommendation:** Add rate limiting to prevent abuse
```bash
npm install express-rate-limit
```

### **5. Authentication**
- **Current:** No authentication required
- **Recommendation:** Add authentication for production deployment

---

## 📈 Performance Benchmarks

### **server.js (Current Production)**

| Metric | Value |
|--------|-------|
| URLs Processed | 1 at a time (sequential) |
| Time per URL | 20-30 seconds |
| 10 URLs | ~3-5 minutes |
| 50 URLs | ~10-15 minutes |
| Memory Usage | 500MB-1GB |
| CPU Usage | Low-Medium |

### **server.optimized.js (Alternative)**

| Metric | Value |
|--------|-------|
| URLs Processed | 5 at a time (parallel) |
| Time per URL | 10-15 seconds |
| 10 URLs | ~30-60 seconds |
| 50 URLs | ~3-5 minutes |
| Memory Usage | 1-2GB |
| CPU Usage | Medium-High |

**Performance Improvement:** 3-5x faster for large batches

---

## 📞 Monitoring & Logging

### **Application Logs**

**Local Development:**
```bash
# Console output shows:
Server running at http://localhost:8080
```

**Docker:**
```bash
docker logs -f comment-fetcher
```

**Google Cloud:**
```bash
# App Engine
gcloud app logs tail -s default

# Cloud Run
gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=comment-fetcher" --limit 50
```

### **Health Checks**

**Endpoint:** `GET /`  
**Expected Response:** 200 OK (serves index.html)

**Monitoring Script:**
```bash
#!/bin/bash
while true; do
  curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8080/
  sleep 60
done
```

### **Recommended Monitoring**

1. **Uptime Monitoring:** Pingdom, UptimeRobot
2. **Error Tracking:** Sentry, Rollbar
3. **Performance Monitoring:** New Relic, Datadog
4. **Log Aggregation:** Google Cloud Logging, Splunk

---

## 🔄 Version History

| Version | Date | Changes | Server File |
|---------|------|---------|-------------|
| 1.0.0 | 2024 | Initial production release | server.js |

---

## 📋 Pre-Deployment Checklist

- [ ] Node.js 20.x installed
- [ ] All dependencies installed (`npm install`)
- [ ] Environment variables configured
- [ ] Dockerfile tested locally
- [ ] GCP project configured
- [ ] Service account permissions verified
- [ ] Monitoring/alerting configured
- [ ] Backup/rollback plan in place
- [ ] Security review completed
- [ ] Load testing performed (if high traffic expected)

---

## 🎯 Decision Matrix: Which Server File to Use?

### **Use server.js if:**
✅ Processing < 20 URLs per batch  
✅ Limited server resources (< 2GB RAM)  
✅ Simpler deployment preferred  
✅ Easier debugging required  
✅ Lower cost priority  

### **Use server.optimized.js if:**
✅ Processing 20-50+ URLs regularly  
✅ High-performance requirements  
✅ Sufficient resources (2GB+ RAM)  
✅ Faster processing time critical  
✅ Willing to manage additional complexity  

---

## 📧 Support & Escalation

### **For Technical Issues:**
1. Check this documentation
2. Review application logs
3. Check troubleshooting section
4. Contact development team

### **For Deployment Issues:**
1. Verify all prerequisites
2. Check GCP quotas and permissions
3. Review deployment logs
4. Contact DevOps team

---

## 📄 Additional Resources

- **Node.js Documentation:** https://nodejs.org/docs/
- **Puppeteer Documentation:** https://pptr.dev/
- **Express.js Documentation:** https://expressjs.com/
- **Google Cloud App Engine:** https://cloud.google.com/appengine/docs
- **Docker Documentation:** https://docs.docker.com/

---

---

## ⚡ Quick Reference Commands

### **Local Development**
```bash
# Install dependencies
npm install

# Start server (current production)
npm start

# Start optimized server (if configured)
node server.optimized.js

# Access application
open http://localhost:8080
```

### **Docker**
```bash
# Build
docker build -t comment-fetcher .

# Run
docker run -d -p 8080:8080 --name comment-fetcher comment-fetcher

# Logs
docker logs -f comment-fetcher

# Stop
docker stop comment-fetcher && docker rm comment-fetcher
```

### **Google Cloud**
```bash
# Deploy to App Engine
gcloud app deploy

# View logs
gcloud app logs tail -s default

# Open in browser
gcloud app browse
```

---

**Document Version:** 1.0
**Last Updated:** 2024
**Maintained By:** Development Team
**For IT Teams:** This is the authoritative deployment guide

