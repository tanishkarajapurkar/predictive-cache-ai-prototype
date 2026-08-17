# ⚡ AI-Powered Predictive Caching Gateway

> **A real-time intelligent caching middleware powered by Machine Learning, Node.js, Express, and Redis (with high-speed zero-config fallback).**
> **100% Ready for 1-Click Deployment on Vercel.**

---

## ☁️ Deploying on Vercel (1-Click Deployment)

### Method 1: Deploy via GitHub (Recommended)

1. **Push this project to a GitHub Repository:**
   ```bash
   git init
   git add .
   git commit -m "Initial commit: AI-Powered Predictive Caching Gateway"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/predictive-cache-ai.git
   git push -u origin main
   ```

2. **Import into Vercel:**
   - Go to [vercel.com](https://vercel.com) and log in.
   - Click **"Add New..."** → **"Project"**.
   - Select your GitHub repository `predictive-cache-ai`.
   - Keep default settings (**Framework Preset: Other** / **Root Directory: `./`**).
   - Click **"Deploy"**!

3. **(Optional) Add Cloud Redis via Upstash (Free):**
   - In your Vercel Project Dashboard, click the **"Storage"** tab.
   - Click **"Create Database"** → Select **"Upstash Redis"** (Free Tier).
   - Vercel will automatically inject `KV_URL` / `REDIS_URL`.
   - Your deployed prototype will automatically connect to live cloud Redis with zero code changes!

---

### Method 2: Deploy via Vercel CLI

```bash
# Install Vercel CLI if you haven't already
npm install -g vercel

# Login to your Vercel account
vercel login

# Deploy directly from this directory
vercel
```

Follow the prompts (accept defaults by pressing Enter). Your app will be live with a public URL in seconds!

---

## 🏗️ Project Structure for Vercel

```text
predictive-cache-prototype/
├── vercel.json               # Vercel routing and serverless rewrites
├── package.json              # Root dependencies (Express, CORS, ioredis)
├── .gitignore                # Excludes node_modules, temp files
├── public/                   # Frontend assets (Static on Vercel)
│   ├── index.html            # Real-time Interactive Dashboard UI
│   ├── styles.css            # Dark-mode glassmorphic styling
│   └── app.js                # Live polling & hackathon demo controls
├── api/                      # Vercel Serverless Functions
│   ├── index.js              # Express Gateway Serverless Entry Point
│   ├── cacheManager.js       # Redis / Upstash / In-Memory Cache Store
│   ├── analyticsEngine.js    # Embedded ML Prediction Engine
│   └── dbSimulator.js        # Realistic Database Latency Simulation
├── ai_service/               # Python ML Model Training & Standalone Service
│   ├── train_model.py        # Model training script (Random Forest)
│   ├── server.py             # FastAPI microservice
│   └── requirements.txt      # Python dependencies
├── run_demo.bat              # Local 1-click Windows batch launcher
├── run_demo.ps1              # Local PowerShell launcher
└── README.md                 # Documentation & Presentation Guide
```

---

## 🎯 The Core Pitch (For Judges)

> *"Our ML model predicts the probability that a resource will be requested again within the next 60 seconds. Rather than relying on reactive LRU/LFU eviction once memory is already saturated, our system dynamically adjusts Redis TTLs and proactively pre-fetches high-confidence resources before the user requests them, eliminating cold misses and cutting database load by over 60%."*

---

## 🎬 4-Minute Hackathon Demonstration Walkthrough

| Demo Step | Action | What to Explain to Judges | Expected Visual Metric |
| :--- | :--- | :--- | :--- |
| **Demo 1: Cold Cache Miss** | Click **"Run Demo 1"** | *"The cache is cold for `/api/products`. The request misses the cache, triggers a database query taking 180ms, and sets the value in Redis via Cache-Aside."* | **MISS ❌**<br>Latency: `~185 ms` |
| **Demo 2: Warm Cache Hit** | Click **"Run Demo 2"** | *"The subsequent request for `/api/products` is served directly from Redis memory in sub-25ms — achieving an 88% latency drop."* | **HIT ✅**<br>Latency: `~20 ms` |
| **Demo 3: AI Traffic Surge & Dynamic TTL** | Click **"Run Demo 3"** | *"When a burst of traffic hits `/products` and `/news`, our ML model evaluates rolling frequency, recency, and velocity. `/products` gets a 99% re-request probability, raising its TTL to 300s and triggering proactive pre-caching. Low-traffic `/orders` drops to 5% probability and is demoted to a 30s eviction candidate."* | **HIGH (99%) 🟢** TTL: `300s`<br>**LOW (5%) 🔴** TTL: `30s` |
| **Impact Summary** | Point to Metrics Cards | *"The dashboard shows overall Cache Hit Ratio (85%+), Database Load Reduction (65%+ saved), and active dynamic TTL management."* | **↓ 65%+ DB Saved** |

---

## 💻 Running Locally

```cmd
run_demo.bat
```
*(Or `npm start` at root to run locally on `http://localhost:3000`)*
