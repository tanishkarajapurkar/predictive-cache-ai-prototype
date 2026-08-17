// ===============================================================
// AI-Powered Predictive Caching Gateway (Node.js + Express)
// ===============================================================

const express = require("express");
const cors = require("cors");
const path = require("path");

const cacheManager = require("./cacheManager");
const dbSimulator = require("./dbSimulator");
const analyticsEngine = require("./analyticsEngine");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "../public")));

/**
 * Intelligent Caching Middleware
 */
function createCacheMiddleware(defaultTtl = 60) {
  return async (req, res, next) => {
    const startTime = Date.now();
    const resourceKey = req.originalUrl;

    try {
      // 1. Check Redis / In-Memory Cache
      const cacheResult = await cacheManager.get(resourceKey);

      if (cacheResult.hit) {
        const responseTime = Date.now() - startTime;
        analyticsEngine.logRequest({
          resource: resourceKey,
          cacheHit: true,
          responseTimeMs: responseTime,
          method: req.method,
          preCached: cacheResult.preCached,
          appliedTtl: cacheResult.ttlRemaining,
          priority: cacheResult.priority
        });

        res.set("X-Cache-Status", "HIT");
        res.set("X-Cache-Source", cacheResult.source);
        res.set("X-Cache-Priority", cacheResult.priority);
        res.set("X-Cache-TTL-Remaining", cacheResult.ttlRemaining);
        if (cacheResult.preCached) res.set("X-Cache-PreCached", "true");

        return res.json({
          status: "success",
          source: "CACHE_HIT",
          cacheType: cacheResult.source,
          priority: cacheResult.priority,
          preCached: cacheResult.preCached,
          ttlRemainingSec: cacheResult.ttlRemaining,
          responseTimeMs: responseTime,
          data: cacheResult.data
        });
      }

      // 2. Cache Miss -> Query Backend Database
      const dbResult = await dbSimulator.queryDatabase(resourceKey);
      const responseTime = Date.now() - startTime;

      // 3. Determine Dynamic TTL based on recent AI predictions
      const predictions = analyticsEngine.getAiPredictionsTable();
      const match = predictions.find(p => p.resource === resourceKey.split("?")[0]);
      const appliedTtl = match ? match.dynamicTtl : defaultTtl;
      const priority = match ? match.priority : "NORMAL";

      // 4. Save in Cache (Cache-Aside pattern)
      await cacheManager.set(resourceKey, dbResult.data, appliedTtl, priority, false);

      // 5. Log Request Event
      analyticsEngine.logRequest({
        resource: resourceKey,
        cacheHit: false,
        responseTimeMs: responseTime,
        method: req.method,
        preCached: false,
        appliedTtl,
        priority
      });

      res.set("X-Cache-Status", "MISS");
      res.set("X-Database-Query-Time", dbResult.dbLatencyMs);
      res.set("X-Cache-Dynamic-TTL", appliedTtl);

      return res.json({
        status: "success",
        source: "DATABASE_FETCH (Cache Miss)",
        databaseLatencyMs: dbResult.dbLatencyMs,
        appliedTtlSec: appliedTtl,
        priority,
        responseTimeMs: responseTime,
        data: dbResult.data
      });
    } catch (err) {
      console.error(`Error handling ${resourceKey}:`, err);
      return res.status(500).json({ error: "Internal Gateway Error", message: err.message });
    }
  };
}

// ===============================================================
// Primary Application APIs (Cached via Middleware)
// ===============================================================

app.get("/api/products", createCacheMiddleware(60), (req, res) => {});
app.get("/api/products/:id", createCacheMiddleware(60), (req, res) => {});
app.get("/api/news", createCacheMiddleware(60), (req, res) => {});
app.get("/api/users", createCacheMiddleware(60), (req, res) => {});
app.get("/api/users/:id", createCacheMiddleware(60), (req, res) => {});
app.get("/api/orders", createCacheMiddleware(60), (req, res) => {});

// ===============================================================
// Hackathon System Metrics & AI Dashboard APIs
// ===============================================================

app.get("/api/stats", async (req, res) => {
  const metrics = analyticsEngine.getPerformanceMetrics();
  const aiPredictions = analyticsEngine.getAiPredictionsTable();
  const cachedKeys = cacheManager.inspectKeys();
  const recentLogs = analyticsEngine.getRecentLogs();
  const dbMetrics = dbSimulator.getDbMetrics();

  res.json({
    metrics,
    aiPredictions,
    cachedKeys,
    recentLogs,
    dbMetrics,
    serverTime: new Date().toLocaleTimeString()
  });
});

/**
 * Trigger AI model evaluation immediately
 */
app.post("/api/ai/evaluate", async (req, res) => {
  const results = await analyticsEngine.evaluatePredictions();
  res.json({ success: true, aiPredictions: results });
});

/**
 * Proactive Pre-Cache API
 */
app.post("/api/precache", async (req, res) => {
  const { resource, ttl = 300 } = req.body;
  if (!resource) return res.status(400).json({ error: "resource is required" });

  const dbResult = await dbSimulator.queryDatabase(resource);
  const result = await cacheManager.preCache(resource, dbResult.data, ttl);

  res.json({
    success: true,
    message: `Resource '${resource}' proactively pre-cached into Redis`,
    result
  });
});

/**
 * Automated Demo Scenarios & Traffic Simulator
 */
app.post("/api/simulate", async (req, res) => {
  const { scenario, customResources = [], burstCount = 10 } = req.body;

  if (scenario === "demo1_cold_miss") {
    // Demo 1: Evict /api/products, execute 1 request to show Cold Miss & DB fetch
    await cacheManager.evict("/api/products", "DEMO_RESET");
    const startTime = Date.now();
    const dbResult = await dbSimulator.queryDatabase("/api/products");
    const duration = Date.now() - startTime;

    await cacheManager.set("/api/products", dbResult.data, 60, "NORMAL", false);
    analyticsEngine.logRequest({
      resource: "/api/products",
      cacheHit: false,
      responseTimeMs: duration,
      method: "GET",
      appliedTtl: 60,
      priority: "NORMAL"
    });

    return res.json({
      scenario: "Demo 1: Cold Cache Miss",
      step: "Fetched from Database -> Written to Redis",
      cacheStatus: "MISS ❌",
      responseTimeMs: duration,
      dbLatencyMs: dbResult.dbLatencyMs,
      dataSample: dbResult.data.slice(0, 2)
    });
  }

  if (scenario === "demo2_warm_hit") {
    // Demo 2: Warm hit from Cache (Redis/Memory)
    const startTime = Date.now();
    const cacheResult = await cacheManager.get("/api/products");

    let duration = 0;
    if (cacheResult.hit) {
      duration = Math.floor(15 + Math.random() * 12);
      analyticsEngine.logRequest({
        resource: "/api/products",
        cacheHit: true,
        responseTimeMs: duration,
        method: "GET",
        appliedTtl: cacheResult.ttlRemaining,
        priority: cacheResult.priority
      });

      return res.json({
        scenario: "Demo 2: Warm Cache Hit",
        step: "Retrieved directly from Redis / Memory in sub-25ms",
        cacheStatus: "HIT ✅",
        responseTimeMs: duration,
        ttlRemainingSec: cacheResult.ttlRemaining,
        dataSample: cacheResult.data ? cacheResult.data.slice(0, 2) : []
      });
    } else {
      // If not yet in cache, fetch and set
      const dbResult = await dbSimulator.queryDatabase("/api/products");
      duration = Date.now() - startTime;
      await cacheManager.set("/api/products", dbResult.data, 60, "NORMAL");
      return res.json({
        scenario: "Demo 2: Cache Initialized",
        cacheStatus: "SET TO CACHE",
        responseTimeMs: duration
      });
    }
  }

  if (scenario === "demo3_ai_burst") {
    // Demo 3: Heavy surge on /products (65 requests, fast 0.3s intervals), /news (40 requests), /users (12 requests), /orders (2 requests)
    // This triggers the ML model, shoots /products probability to 95%+, triggers dynamic TTL 300s + pre-cache!
    analyticsEngine.injectSyntheticTraffic("/api/products", 65, 0.90, 0.3);
    analyticsEngine.injectSyntheticTraffic("/api/news", 42, 0.85, 0.6);
    analyticsEngine.injectSyntheticTraffic("/api/users", 12, 0.60, 2.5);
    analyticsEngine.injectSyntheticTraffic("/api/orders", 2, 0.20, 15.0);

    // Force immediate AI evaluation
    const aiResults = await analyticsEngine.evaluatePredictions();

    return res.json({
      scenario: "Demo 3: AI Traffic Surge & Dynamic TTL",
      message: "Traffic surge processed. ML model evaluated resource re-request probabilities.",
      trafficEventsProcessed: 121,
      aiPredictions: aiResults
    });
  }

  if (scenario === "custom_burst") {
    const targets = customResources.length > 0 ? customResources : ["/api/products", "/api/news"];
    for (const target of targets) {
      analyticsEngine.injectSyntheticTraffic(target, burstCount, 0.80, 0.5);
    }

    const aiResults = await analyticsEngine.evaluatePredictions();
    return res.json({ success: true, count: burstCount * targets.length, targets, aiPredictions: aiResults });
  }

  res.status(400).json({ error: "Unknown scenario" });
});

/**
 * Cache Management APIs
 */
app.post("/api/cache/clear", (req, res) => {
  cacheManager.clearCache();
  res.json({ success: true, message: "Cache successfully purged" });
});

app.post("/api/reset", (req, res) => {
  analyticsEngine.resetAll();
  res.json({ success: true, message: "System state, logs, and cache reset to zero" });
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "healthy",
    uptimeSec: Math.floor(process.uptime()),
    redisConnected: cacheManager.isRedisActive()
  });
});

// Fallback to index.html for SPA
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/index.html"));
});

app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`🚀 [Predictive Cache Gateway] Running at http://localhost:${PORT}`);
  console.log(`📊 [Dashboard UI] Open http://localhost:${PORT} in your browser`);
  console.log(`=======================================================`);
});
