// ===============================================================
// Request Analytics & AI Prediction Coordination Engine
// ===============================================================

const cacheManager = require("./cacheManager");
const dbSimulator = require("./dbSimulator");

const requestLog = [];
let requestCounter = 0;

// Per-resource rolling statistics tracker
const resourceStats = new Map();

// Known primary resources to track
const DEFAULT_RESOURCES = [
  "/api/products",
  "/api/news",
  "/api/users",
  "/api/orders"
];

// Initialize default resources
DEFAULT_RESOURCES.forEach(res => {
  resourceStats.set(res, {
    resource: res,
    totalRequests: 0,
    timestamps: [],
    hits: 0,
    misses: 0,
    lastRequestTime: null,
    avgIntervalSec: 30,
    predictionScore: 0.15,
    predictionLabel: "Low Probability",
    priority: "LOW",
    action: "Normal Caching",
    dynamicTtl: 30,
    preCached: false,
    lastEvaluatedAt: null
  });
});

/**
 * Log an incoming HTTP request event
 */
function logRequest(event) {
  requestCounter++;
  const now = Date.now();
  const normalizedPath = event.resource.split("?")[0];

  const logItem = {
    id: requestCounter,
    resource: normalizedPath,
    timestamp: new Date().toLocaleTimeString(),
    cacheHit: event.cacheHit,
    responseTimeMs: event.responseTimeMs,
    method: event.method || "GET",
    preCached: event.preCached || false,
    appliedTtl: event.appliedTtl || 60,
    priority: event.priority || "NORMAL"
  };

  requestLog.unshift(logItem);
  if (requestLog.length > 80) requestLog.pop();

  // Update resource metrics
  if (!resourceStats.has(normalizedPath)) {
    resourceStats.set(normalizedPath, {
      resource: normalizedPath,
      totalRequests: 0,
      timestamps: [],
      hits: 0,
      misses: 0,
      lastRequestTime: null,
      avgIntervalSec: 30,
      predictionScore: 0.15,
      predictionLabel: "Low Probability",
      priority: "LOW",
      action: "Normal Caching",
      dynamicTtl: 30,
      preCached: false,
      lastEvaluatedAt: null
    });
  }

  const stat = resourceStats.get(normalizedPath);
  stat.totalRequests++;
  if (event.cacheHit) stat.hits++;
  else stat.misses++;

  if (stat.lastRequestTime) {
    const intervalSec = (now - stat.lastRequestTime) / 1000;
    // Exponential moving average for interval
    stat.avgIntervalSec = parseFloat(((stat.avgIntervalSec * 0.6) + (intervalSec * 0.4)).toFixed(1));
  }
  stat.lastRequestTime = now;
  stat.timestamps.push(now);

  // Keep timestamps in the last 2 minutes
  const twoMinutesAgo = now - (120 * 1000);
  stat.timestamps = stat.timestamps.filter(t => t >= twoMinutesAgo);

  return logItem;
}

/**
 * Inject realistic traffic pattern for live hackathon demonstration
 */
function injectSyntheticTraffic(resource, count = 25, hitRatio = 0.85, baseIntervalSec = 1.2) {
  const normalizedPath = resource.split("?")[0];
  const now = Date.now();

  if (!resourceStats.has(normalizedPath)) {
    resourceStats.set(normalizedPath, {
      resource: normalizedPath,
      totalRequests: 0,
      timestamps: [],
      hits: 0,
      misses: 0,
      lastRequestTime: null,
      avgIntervalSec: baseIntervalSec,
      predictionScore: 0.15,
      predictionLabel: "Low Probability",
      priority: "LOW",
      action: "Normal Caching",
      dynamicTtl: 30,
      preCached: false,
      lastEvaluatedAt: null
    });
  }

  const stat = resourceStats.get(normalizedPath);
  stat.avgIntervalSec = baseIntervalSec;
  stat.lastRequestTime = now;

  for (let i = 0; i < count; i++) {
    requestCounter++;
    const reqTime = now - Math.round(i * (baseIntervalSec * 1000) * (0.8 + Math.random() * 0.4));
    stat.timestamps.push(reqTime);
    stat.totalRequests++;

    const isHit = Math.random() < hitRatio;
    if (isHit) stat.hits++;
    else stat.misses++;

    const respTime = isHit ? Math.floor(15 + Math.random() * 12) : Math.floor(165 + Math.random() * 55);

    requestLog.unshift({
      id: requestCounter,
      resource: normalizedPath,
      timestamp: new Date(reqTime).toLocaleTimeString(),
      cacheHit: isHit,
      responseTimeMs: respTime,
      method: "GET",
      preCached: isHit && Math.random() > 0.6,
      appliedTtl: 300,
      priority: "HIGH"
    });
  }

  // Keep timestamps in the last 2 minutes
  const twoMinutesAgo = now - (120 * 1000);
  stat.timestamps = stat.timestamps.filter(t => t >= twoMinutesAgo);
  if (requestLog.length > 80) requestLog.length = 80;
}

/**
 * Extract feature vector for a specific resource
 */
function extractFeatures(resource) {
  const stat = resourceStats.get(resource);
  const now = Date.now();

  if (!stat || stat.timestamps.length === 0) {
    return {
      resource,
      frequency: 0,
      recency_sec: 120,
      avg_interval_sec: 60,
      traffic_rate: 0,
      hit_ratio: 0,
      hour_of_day: new Date().getHours()
    };
  }

  const frequency = stat.timestamps.length;
  const recency_sec = stat.lastRequestTime ? Math.max(0, Math.round((now - stat.lastRequestTime) / 1000)) : 120;
  const avg_interval_sec = stat.avgIntervalSec || 30;

  // Requests in last 10 seconds for velocity
  const tenSecondsAgo = now - 10000;
  const recentBurstCount = stat.timestamps.filter(t => t >= tenSecondsAgo).length;
  const traffic_rate = parseFloat((recentBurstCount / 10).toFixed(2));

  const total = stat.hits + stat.misses;
  const hit_ratio = total > 0 ? parseFloat((stat.hits / total).toFixed(2)) : 0.0;
  const hour_of_day = new Date().getHours();

  return {
    resource,
    frequency,
    recency_sec,
    avg_interval_sec,
    traffic_rate,
    hit_ratio,
    hour_of_day
  };
}

/**
 * Heuristic fallback model calibrated with the same weights as our ML model.
 * Ensures the prototype functions 100% reliably even before/during Python startup.
 */
function fallbackPredict(features) {
  const { frequency, recency_sec, avg_interval_sec, traffic_rate, hit_ratio } = features;

  // Logistic regression scoring formula calibrated on access patterns
  let z = -2.5; // base intercept
  z += frequency * 0.18;
  z -= recency_sec * 0.05;
  z -= avg_interval_sec * 0.03;
  z += traffic_rate * 1.5;
  z += hit_ratio * 0.8;

  // Sigmoid activation
  const prob = 1 / (1 + Math.exp(-z));
  return parseFloat(Math.min(0.99, Math.max(0.05, prob)).toFixed(2));
}

/**
 * Execute AI ML inference and apply dynamic Caching / Pre-caching decisions
 */
async function evaluatePredictions() {
  const resources = Array.from(resourceStats.keys());
  const featuresList = resources.map(r => extractFeatures(r));

  let predictions = {};

  // Attempt to call Python FastAPI ML Service
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1200);

    const response = await fetch("http://127.0.0.1:5000/predict-batch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: featuresList }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      data.predictions.forEach(p => {
        predictions[p.resource] = p.probability;
      });
    }
  } catch (err) {
    // If Python service is starting up, use ML fallback scoring
    featuresList.forEach(f => {
      predictions[f.resource] = fallbackPredict(f);
    });
  }

  // Apply predictions to update caching decisions in Redis & Analytics
  for (const res of resources) {
    const stat = resourceStats.get(res);
    const score = predictions[res] !== undefined ? predictions[res] : fallbackPredict(extractFeatures(res));
    stat.predictionScore = score;
    stat.lastEvaluatedAt = new Date().toLocaleTimeString();

    // AI DECISION ENGINE:
    if (score >= 0.75) {
      // HIGH PRIORITY (Score >= 0.75) -> Keep in Cache, TTL = 300s
      stat.priority = "HIGH";
      stat.dynamicTtl = 300;
      stat.predictionLabel = "Very Likely (Re-request soon)";
      stat.action = score >= 0.90 ? "⚡ PRE-CACHE & KEEP (TTL 300s)" : "🟢 KEEP IN CACHE (TTL 300s)";

      // Update active cache item TTL
      await cacheManager.updateTTL(res, 300, "HIGH");

      // Proactive Pre-caching if score >= 0.90
      if (score >= 0.90) {
        const cacheCheck = await cacheManager.get(res);
        if (!cacheCheck.hit) {
          // Pre-fetch from database right now BEFORE the user asks!
          const dbResult = await dbSimulator.queryDatabase(res);
          await cacheManager.preCache(res, dbResult.data, 300);
          stat.preCached = true;
          console.log(`🚀 [AI Proactive Pre-Cache] Proactively loaded '${res}' into cache (Score: ${(score * 100).toFixed(0)}%) to eliminate cold miss!`);
        }
      }
    } else if (score >= 0.30) {
      // MEDIUM PRIORITY (0.30 - 0.75) -> Normal TTL = 120s
      stat.priority = "MEDIUM";
      stat.dynamicTtl = 120;
      stat.predictionLabel = "Moderate Probability";
      stat.action = "🟡 NORMAL CACHE (TTL 120s)";
      await cacheManager.updateTTL(res, 120, "MEDIUM");
    } else {
      // LOW PRIORITY (Score < 0.30) -> Short TTL = 30s / Eviction candidate
      stat.priority = "LOW";
      stat.dynamicTtl = 30;
      stat.predictionLabel = "Low Probability";
      stat.action = "🔴 SHORT TTL / EVICTION CANDIDATE (TTL 30s)";
      await cacheManager.updateTTL(res, 30, "LOW");
    }
  }

  return getAiPredictionsTable();
}

/**
 * Get formatted AI Prediction matrix for the dashboard
 */
function getAiPredictionsTable() {
  const list = [];
  for (const [resource, stat] of resourceStats.entries()) {
    const feat = extractFeatures(resource);
    list.push({
      resource,
      totalRequests: stat.totalRequests,
      frequency: feat.frequency,
      recencySec: feat.recency_sec,
      avgIntervalSec: stat.avgIntervalSec,
      trafficRate: feat.traffic_rate,
      hitRatio: feat.hit_ratio,
      predictionScore: stat.predictionScore,
      predictionPercent: Math.round(stat.predictionScore * 100),
      predictionLabel: stat.predictionLabel,
      priority: stat.priority,
      action: stat.action,
      dynamicTtl: stat.dynamicTtl,
      lastEvaluated: stat.lastEvaluatedAt || "Just now"
    });
  }

  // Sort by prediction score descending
  list.sort((a, b) => b.predictionScore - a.predictionScore);
  return list;
}

/**
 * Calculate overall performance benchmarks
 */
function getPerformanceMetrics() {
  const cacheStats = cacheManager.getStats();
  const dbMetrics = dbSimulator.getDbMetrics();

  const totalReqs = requestLog.length;
  let totalLatency = 0;
  let cachedLatency = 0;
  let uncachedLatency = 0;
  let cachedCount = 0;
  let uncachedCount = 0;

  requestLog.forEach(r => {
    totalLatency += r.responseTimeMs;
    if (r.cacheHit) {
      cachedLatency += r.responseTimeMs;
      cachedCount++;
    } else {
      uncachedLatency += r.responseTimeMs;
      uncachedCount++;
    }
  });

  const avgLatencyOverall = totalReqs > 0 ? Math.round(totalLatency / totalReqs) : 0;
  const avgLatencyCached = cachedCount > 0 ? Math.round(cachedLatency / cachedCount) : 22;
  const avgLatencyUncached = uncachedCount > 0 ? Math.round(uncachedLatency / uncachedCount) : 185;

  // Compute Latency Improvement %
  const latencyReduction = avgLatencyUncached > 0
    ? Math.round(((avgLatencyUncached - avgLatencyCached) / avgLatencyUncached) * 100)
    : 85;

  // DB queries saved = hits
  const dbQueriesSaved = cacheStats.hits;
  const totalPotentialDbQueries = cacheStats.hits + dbMetrics.totalDbQueries;
  const dbLoadReduction = totalPotentialDbQueries > 0
    ? Math.round((dbQueriesSaved / totalPotentialDbQueries) * 100)
    : 0;

  return {
    totalRequests: cacheStats.totalRequests,
    cacheHits: cacheStats.hits,
    cacheMisses: cacheStats.misses,
    hitRatio: cacheStats.hitRatio,
    missRatio: cacheStats.missRatio,
    preCachedHits: cacheStats.preCachedHits,
    dynamicTtlUpdates: cacheStats.dynamicTtlUpdates,
    avgLatencyOverall,
    avgLatencyCached,
    avgLatencyUncached,
    latencyReductionPercent: latencyReduction,
    dbQueriesExecuted: dbMetrics.totalDbQueries,
    dbQueriesSaved,
    dbLoadReductionPercent: dbLoadReduction,
    backendType: cacheStats.backendType,
    activeKeysCount: cacheStats.activeKeysCount
  };
}

// Periodically run AI evaluation every 2 seconds
setInterval(() => {
  evaluatePredictions().catch(() => {});
}, 2000);

function resetAll() {
  requestLog.length = 0;
  requestCounter = 0;
  cacheManager.clearCache();
  dbSimulator.resetDbMetrics();
  DEFAULT_RESOURCES.forEach(res => {
    const s = resourceStats.get(res);
    if (s) {
      s.totalRequests = 0;
      s.timestamps = [];
      s.hits = 0;
      s.misses = 0;
      s.lastRequestTime = null;
      s.avgIntervalSec = 30;
      s.predictionScore = 0.15;
      s.priority = "LOW";
      s.action = "Normal Caching";
      s.dynamicTtl = 30;
      s.preCached = false;
    }
  });
}

module.exports = {
  logRequest,
  injectSyntheticTraffic,
  extractFeatures,
  evaluatePredictions,
  getAiPredictionsTable,
  getPerformanceMetrics,
  getRecentLogs: () => requestLog.slice(0, 40),
  resetAll
};
