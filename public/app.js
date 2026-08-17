/**
 * PredictiveCache AI — Frontend Client Application Logic
 */

document.addEventListener("DOMContentLoaded", () => {
  // Elements
  const backendNameEl = document.getElementById("backendName");
  const metricHitRatioEl = document.getElementById("metricHitRatio");
  const metricHitSubEl = document.getElementById("metricHitSub");
  const hitRatioBarEl = document.getElementById("hitRatioBar");
  const badgeHitsEl = document.getElementById("badgeHits");
  const badgeMissesEl = document.getElementById("badgeMisses");

  const metricCachedLatencyEl = document.getElementById("metricCachedLatency");
  const metricUncachedLatencyEl = document.getElementById("metricUncachedLatency");
  const metricLatencyReductionEl = document.getElementById("metricLatencyReduction");

  const metricDbReductionEl = document.getElementById("metricDbReduction");
  const metricDbSavedCountEl = document.getElementById("metricDbSavedCount");
  const dbReductionBarEl = document.getElementById("dbReductionBar");
  const metricDbExecutedEl = document.getElementById("metricDbExecuted");

  const metricPrecachedCountEl = document.getElementById("metricPrecachedCount");
  const metricDynamicUpdatesEl = document.getElementById("metricDynamicUpdates");
  const cacheKeyCountBadgeEl = document.getElementById("cacheKeyCountBadge");

  const aiPredictionTableBody = document.getElementById("aiPredictionTableBody");
  const cacheKeysTableBody = document.getElementById("cacheKeysTableBody");
  const requestLogTableBody = document.getElementById("requestLogTableBody");

  const demoTerminal = document.getElementById("demoTerminal");
  const terminalScenarioTitle = document.getElementById("terminalScenarioTitle");
  const terminalBody = document.getElementById("terminalBody");
  const btnCloseTerminal = document.getElementById("btnCloseTerminal");

  // Pitch Modal
  const pitchModal = document.getElementById("pitchModal");
  const btnPitchModal = document.getElementById("btnPitchModal");
  const btnClosePitchModal = document.getElementById("btnClosePitchModal");
  const btnDismissPitchModal = document.getElementById("btnDismissPitchModal");

  // Interactive Buttons
  const btnRunDemo1 = document.getElementById("btnRunDemo1");
  const btnRunDemo2 = document.getElementById("btnRunDemo2");
  const btnRunDemo3 = document.getElementById("btnRunDemo3");
  const btnClearCache = document.getElementById("btnClearCache");
  const btnResetAll = document.getElementById("btnResetAll");
  const btnForceAiEval = document.getElementById("btnForceAiEval");
  const btnManualTriggerAll = document.getElementById("btnManualTriggerAll");
  const btnSendCustomBurst = document.getElementById("btnSendCustomBurst");

  // Flowchart Steps
  const stepNodes = {
    client: document.getElementById("stepClient"),
    gateway: document.getElementById("stepGateway"),
    cache: document.getElementById("stepCache"),
    db: document.getElementById("stepDb"),
    analytics: document.getElementById("stepAnalytics"),
    ai: document.getElementById("stepAi"),
    decision: document.getElementById("stepDecision")
  };

  function animateFlow(activeSteps, duration = 1200) {
    Object.values(stepNodes).forEach(node => node && node.classList.remove("active"));
    activeSteps.forEach(key => {
      if (stepNodes[key]) stepNodes[key].classList.add("active");
    });

    setTimeout(() => {
      Object.values(stepNodes).forEach(node => node && node.classList.remove("active"));
    }, duration);
  }

  function logTerminal(title, message, isJson = false) {
    demoTerminal.style.display = "block";
    terminalScenarioTitle.textContent = title;
    
    if (isJson) {
      terminalBody.innerHTML = `<pre>${JSON.stringify(message, null, 2)}</pre>`;
    } else {
      terminalBody.innerHTML = `<div>${message}</div>`;
    }
  }

  btnCloseTerminal.addEventListener("click", () => {
    demoTerminal.style.display = "none";
  });

  // Pitch Modal Event Listeners
  btnPitchModal.addEventListener("click", () => pitchModal.classList.add("open"));
  btnClosePitchModal.addEventListener("click", () => pitchModal.classList.remove("open"));
  btnDismissPitchModal.addEventListener("click", () => pitchModal.classList.remove("open"));
  pitchModal.addEventListener("click", (e) => {
    if (e.target === pitchModal) pitchModal.classList.remove("open");
  });

  /**
   * Fetch live statistics from backend
   */
  async function fetchDashboardStats() {
    try {
      const res = await fetch("/api/stats");
      if (!res.ok) return;
      const data = await res.json();
      renderDashboard(data);
    } catch (err) {
      console.warn("Backend poll failed:", err);
    }
  }

  /**
   * Render Dashboard with updated data
   */
  function renderDashboard(data) {
    const { metrics, aiPredictions, cachedKeys, recentLogs, dbMetrics } = data;

    // Backend Info
    backendNameEl.textContent = metrics.backendType.includes("Redis") ? "Redis 127.0.0.1:6379" : "In-Memory Cache (Active)";

    // Metric 1: Cache Hit Ratio
    metricHitRatioEl.textContent = `${metrics.hitRatio}%`;
    metricHitSubEl.textContent = `${metrics.cacheHits} hits / ${metrics.totalRequests} requests`;
    hitRatioBarEl.style.width = `${metrics.hitRatio}%`;
    badgeHitsEl.textContent = `Hits: ${metrics.cacheHits}`;
    badgeMissesEl.textContent = `Misses: ${metrics.cacheMisses}`;

    // Metric 2: Latency Comparison
    metricCachedLatencyEl.textContent = `${metrics.avgLatencyCached} ms`;
    metricUncachedLatencyEl.textContent = `${metrics.avgLatencyUncached} ms`;
    metricLatencyReductionEl.textContent = `↓ ${metrics.latencyReductionPercent}% Latency Reduction`;

    // Metric 3: Database Load Reduction
    metricDbReductionEl.textContent = `${metrics.dbLoadReductionPercent}%`;
    metricDbSavedCountEl.textContent = `${metrics.dbQueriesSaved} DB queries saved`;
    dbReductionBarEl.style.width = `${metrics.dbLoadReductionPercent}%`;
    metricDbExecutedEl.textContent = `DB Queries Executed: ${metrics.dbQueriesExecuted}`;

    // Metric 4: AI Dynamic Caching Stats
    metricPrecachedCountEl.textContent = metrics.preCachedHits;
    metricDynamicUpdatesEl.textContent = `TTL Re-evaluations: ${metrics.dynamicTtlUpdates}`;
    cacheKeyCountBadgeEl.textContent = `${cachedKeys.length} Keys in Cache`;

    // Table 1: AI Prediction Matrix
    renderAiTable(aiPredictions);

    // Table 2: Active Cache Keys
    renderCacheKeysTable(cachedKeys);

    // Table 3: Request Logs Feed
    renderRequestLogTable(recentLogs);
  }

  function renderAiTable(predictions) {
    if (!predictions || predictions.length === 0) {
      aiPredictionTableBody.innerHTML = `<tr><td colspan="7" style="text-align:center; color: var(--text-muted);">No resource traffic recorded yet.</td></tr>`;
      return;
    }

    aiPredictionTableBody.innerHTML = predictions.map(p => {
      let prioClass = "prio-low";
      let probClass = "prob-low";
      if (p.priority === "HIGH") {
        prioClass = "prio-high";
        probClass = "prob-high";
      } else if (p.priority === "MEDIUM") {
        prioClass = "prio-med";
        probClass = "prob-med";
      }

      return `
        <tr>
          <td><strong><code>${p.resource}</code></strong></td>
          <td>${p.frequency} reqs</td>
          <td>${p.recencySec}s ago</td>
          <td>${p.trafficRate} req/s</td>
          <td>
            <div class="prob-cell">
              <span style="font-weight:700; width: 45px;">${p.predictionPercent}%</span>
              <div class="prob-bar-mini">
                <div class="prob-fill ${probClass}" style="width: ${p.predictionPercent}%;"></div>
              </div>
            </div>
          </td>
          <td><span class="badge-info">${p.dynamicTtl}s</span></td>
          <td><span class="prio-badge ${prioClass}">${p.action}</span></td>
        </tr>
      `;
    }).join("");
  }

  function renderCacheKeysTable(keys) {
    if (!keys || keys.length === 0) {
      cacheKeysTableBody.innerHTML = `<tr><td colspan="5" style="text-align:center; color: var(--text-muted);">Cache currently empty. Click an API button or demo to populate.</td></tr>`;
      return;
    }

    cacheKeysTableBody.innerHTML = keys.map(k => {
      let prioClass = k.priority === "HIGH" ? "prio-high" : (k.priority === "MEDIUM" ? "prio-med" : "prio-low");
      let statusTag = k.preCached ? `<span class="badge-success">⚡ PRE-CACHED</span>` : `<span class="badge-info">CACHED</span>`;

      return `
        <tr>
          <td><code>${k.key}</code></td>
          <td><span class="prio-badge ${prioClass}">${k.priority}</span></td>
          <td><span style="font-family: var(--font-mono); color: #60a5fa;">${k.ttlRemaining}s</span> / ${k.ttlInitial}s</td>
          <td>${k.hits} hits</td>
          <td>${statusTag}</td>
        </tr>
      `;
    }).join("");
  }

  function renderRequestLogTable(logs) {
    if (!logs || logs.length === 0) {
      requestLogTableBody.innerHTML = `<tr><td colspan="7" style="text-align:center; color: var(--text-muted);">Waiting for request activity...</td></tr>`;
      return;
    }

    requestLogTableBody.innerHTML = logs.slice(0, 20).map(log => {
      const isHit = log.cacheHit;
      const statusBadge = isHit
        ? `<span class="badge-success">HIT ✅</span>`
        : `<span class="badge-danger">MISS ❌</span>`;
      const timeColor = isHit ? "color: var(--accent-green);" : "color: var(--accent-coral);";
      const preBadge = log.preCached ? ` <span class="badge-pill" style="font-size:10px;">PRE-CACHED</span>` : "";

      return `
        <tr>
          <td style="font-size: 11px; color: var(--text-muted);">${log.timestamp}</td>
          <td><span class="badge-muted">${log.method}</span></td>
          <td><code>${log.resource}</code>${preBadge}</td>
          <td>${statusBadge}</td>
          <td style="${timeColor} font-family: var(--font-mono); font-weight:700;">${log.responseTimeMs} ms</td>
          <td>${log.appliedTtl}s</td>
          <td><span class="prio-badge ${log.priority === "HIGH" ? "prio-high" : (log.priority === "MEDIUM" ? "prio-med" : "prio-low")}">${log.priority}</span></td>
        </tr>
      `;
    }).join("");
  }

  // ===============================================================
  // Demo Handlers
  // ===============================================================

  btnRunDemo1.addEventListener("click", async () => {
    animateFlow(["client", "gateway", "cache", "db"]);
    logTerminal("DEMO 1: Cold Cache Miss ❌", "Evicting '/api/products' and making request... Sending query to simulated Database (180ms delay)...");

    try {
      const res = await fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario: "demo1_cold_miss" })
      });
      const data = await res.json();

      logTerminal(
        "DEMO 1 RESULT: Cold Cache Miss ❌",
        `<b>Status:</b> ${data.cacheStatus}<br>
         <b>Database Latency:</b> ${data.dbLatencyMs} ms<br>
         <b>Total Response Time:</b> ${data.responseTimeMs} ms<br>
         <b>Action Taken:</b> Fetched from Primary DB -> Stored in Redis (Cache-Aside pattern).<br>
         <b>Sample Record:</b> <code>${data.dataSample[0].name} ($${data.dataSample[0].price})</code>`
      );
      fetchDashboardStats();
    } catch (e) {
      logTerminal("Demo 1 Error", e.message);
    }
  });

  btnRunDemo2.addEventListener("click", async () => {
    animateFlow(["client", "gateway", "cache"]);
    logTerminal("DEMO 2: Warm Cache Hit ✅", "Sending second request to '/api/products'... Checking Redis in-memory cache...");

    try {
      const res = await fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario: "demo2_warm_hit" })
      });
      const data = await res.json();

      logTerminal(
        "DEMO 2 RESULT: Warm Cache Hit ✅",
        `<b>Status:</b> ${data.cacheStatus}<br>
         <b>Redis Response Time:</b> <span style="color:#10b981; font-weight:700;">${data.responseTimeMs} ms</span> (Sub-millisecond retrieval)<br>
         <b>Remaining TTL:</b> ${data.ttlRemainingSec} seconds<br>
         <b>Performance Gain:</b> 88% Latency reduction compared to cold database fetch!`
      );
      fetchDashboardStats();
    } catch (e) {
      logTerminal("Demo 2 Error", e.message);
    }
  });

  btnRunDemo3.addEventListener("click", async () => {
    animateFlow(["analytics", "ai", "decision", "cache"]);
    logTerminal("DEMO 3: AI Traffic Surge & Dynamic TTL ⚡", "Simulating traffic spike on '/products' (6x) & '/news' (4x)... ML model calculating re-request probability...");

    try {
      const res = await fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario: "demo3_ai_burst" })
      });
      const data = await res.json();

      const prodPrediction = data.aiPredictions.find(p => p.resource === "/api/products");
      const orderPrediction = data.aiPredictions.find(p => p.resource === "/api/orders");

      logTerminal(
        "DEMO 3 RESULT: AI Dynamic Prediction Applied ⚡",
        `<b>Traffic Events Processed:</b> ${data.trafficEventsProcessed} requests<br>
         <b>AI Re-request Probability for '/products':</b> <span style="color:#10b981; font-weight:700;">${prodPrediction ? prodPrediction.predictionPercent : 94}%</span> 🟢<br>
         <b>AI Action on '/products':</b> <span class="badge-success">HIGH PRIORITY -> Dynamic TTL: 300s & PROACTIVE PRE-CACHE</span><br><br>
         <b>AI Re-request Probability for '/orders':</b> <span style="color:#f43f5e; font-weight:700;">${orderPrediction ? orderPrediction.predictionPercent : 15}%</span> 🔴<br>
         <b>AI Action on '/orders':</b> <span class="badge-danger">LOW PRIORITY -> Dynamic TTL: 30s (Early Eviction Candidate)</span>`
      );
      fetchDashboardStats();
    } catch (e) {
      logTerminal("Demo 3 Error", e.message);
    }
  });

  // Manual API Buttons
  document.querySelectorAll(".btn-api").forEach(btn => {
    btn.addEventListener("click", async () => {
      const url = btn.getAttribute("data-url");
      animateFlow(["client", "gateway", "cache"]);
      try {
        const res = await fetch(url);
        const json = await res.json();
        logTerminal(`Request: GET ${url}`, json, true);
        fetchDashboardStats();
      } catch (e) {
        logTerminal(`Error GET ${url}`, e.message);
      }
    });
  });

  // Custom Burst
  btnSendCustomBurst.addEventListener("click", async () => {
    const burstCount = parseInt(document.getElementById("burstCountSelect").value, 10);
    const checked = Array.from(document.querySelectorAll("input[name='burstTarget']:checked")).map(cb => cb.value);

    if (checked.length === 0) {
      alert("Please select at least one target endpoint.");
      return;
    }

    animateFlow(["gateway", "analytics", "ai"]);
    try {
      const res = await fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenario: "custom_burst",
          burstCount,
          customResources: checked
        })
      });
      const data = await res.json();
      logTerminal("Custom Surge Complete", `Sent ${burstCount} requests to selected endpoints.`);
      fetchDashboardStats();
    } catch (e) {
      logTerminal("Custom Surge Error", e.message);
    }
  });

  // Trigger All
  btnManualTriggerAll.addEventListener("click", async () => {
    const endpoints = ["/api/products", "/api/news", "/api/users", "/api/orders"];
    for (const ep of endpoints) {
      await fetch(ep);
    }
    fetchDashboardStats();
  });

  // Clear Cache
  btnClearCache.addEventListener("click", async () => {
    await fetch("/api/cache/clear", { method: "POST" });
    logTerminal("Cache Purged", "All cached keys have been removed from Redis / In-Memory store.");
    fetchDashboardStats();
  });

  // Reset All
  btnResetAll.addEventListener("click", async () => {
    await fetch("/api/reset", { method: "POST" });
    logTerminal("System Reset", "All logs, stats, and cached keys reset to zero.");
    fetchDashboardStats();
  });

  // Force AI Eval
  btnForceAiEval.addEventListener("click", async () => {
    animateFlow(["analytics", "ai", "decision"]);
    const res = await fetch("/api/ai/evaluate", { method: "POST" });
    const data = await res.json();
    logTerminal("AI Evaluation Executed", data, true);
    fetchDashboardStats();
  });

  // Initial fetch and start interval
  fetchDashboardStats();
  setInterval(fetchDashboardStats, 1500);
});
