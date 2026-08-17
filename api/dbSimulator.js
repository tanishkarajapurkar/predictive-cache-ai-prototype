// ===============================================================
// Simulated Database Layer (PostgreSQL / MongoDB / Microservice)
// ===============================================================

let totalDbQueries = 0;
const dbQueryLog = [];

// Rich Mock Datasets
const MOCK_DB = {
  products: [
    { id: "101", name: "UltraBook Pro X16", category: "Laptops", price: 1499.99, stock: 42, rating: 4.9, tags: ["flagship", "ai-ready", "top-seller"] },
    { id: "102", name: "AuraWave ANC Headphones", category: "Audio", price: 299.99, stock: 120, rating: 4.8, tags: ["wireless", "noise-canceling"] },
    { id: "103", name: "Quantum 4K 144Hz Monitor", category: "Displays", price: 649.00, stock: 18, rating: 4.7, tags: ["gaming", "hdr", "oled"] },
    { id: "104", name: "Apex Pro Mechanical Keyboard", category: "Peripherals", price: 179.50, stock: 85, rating: 4.9, tags: ["rgb", "hot-swap"] },
    { id: "105", name: "ErgoComfort Executive Chair", category: "Furniture", price: 420.00, stock: 12, rating: 4.6, tags: ["lumbar-support", "breathable"] },
    { id: "106", name: "HyperSpeed 2TB NVMe Gen5 SSD", category: "Storage", price: 219.99, stock: 95, rating: 4.9, tags: ["pcie-5", "blazing-fast"] },
    { id: "107", name: "SmartNexus IoT Hub v2", category: "Smart Home", price: 129.00, stock: 64, rating: 4.5, tags: ["matter", "zigbee", "thread"] },
    { id: "108", name: "PulseTrack Elite Smartwatch", category: "Wearables", price: 249.99, stock: 53, rating: 4.8, tags: ["ecg", "gps", "waterproof"] }
  ],
  news: [
    { id: "n-1", title: "AI-Driven Predictive Caching Hits Sub-Millisecond Benchmarks", author: "Dr. Elena Vance", category: "AI & Infrastructure", publishedAt: "10 mins ago", readTime: "4 min read" },
    { id: "n-2", title: "Global Cloud Architecture Report: Cache-Aside vs Predictive Prefetching", author: "Marcus Chen", category: "System Design", publishedAt: "25 mins ago", readTime: "6 min read" },
    { id: "n-3", title: "Next-Gen Microservices Eliminate Database Bottlenecks via Dynamic TTL", author: "Sarah Jenkins", category: "DevOps", publishedAt: "1 hour ago", readTime: "5 min read" },
    { id: "n-4", title: "How High-Traffic E-Commerce Platforms Handle Million-QPS Flash Sales", author: "Alex Rivera", category: "Performance", publishedAt: "2 hours ago", readTime: "7 min read" },
    { id: "n-5", title: "The Evolution of In-Memory Storage: From Simple Key-Value to Intelligent Cache", author: "Kenji Sato", category: "Databases", publishedAt: "4 hours ago", readTime: "3 min read" }
  ],
  users: [
    { id: "u-1", name: "Tanishka Sharma", role: "Principal Engineer", tier: "Enterprise VIP", region: "AP-South", activeSessions: 3 },
    { id: "u-2", name: "David Kim", role: "DevOps Architect", tier: "Pro", region: "US-West", activeSessions: 1 },
    { id: "u-3", name: "Sophia Martinez", role: "Product Manager", tier: "Pro", region: "EU-Central", activeSessions: 2 },
    { id: "u-4", name: "Liam O'Connor", role: "Security Analyst", tier: "Standard", region: "US-East", activeSessions: 1 }
  ],
  orders: [
    { id: "ord-901", customer: "Tanishka Sharma", total: 1799.98, status: "Processing", itemsCount: 2, timestamp: "2 mins ago" },
    { id: "ord-902", customer: "David Kim", total: 299.99, status: "Shipped", itemsCount: 1, timestamp: "18 mins ago" },
    { id: "ord-903", customer: "Sophia Martinez", total: 649.00, status: "Delivered", itemsCount: 1, timestamp: "1 hour ago" },
    { id: "ord-904", customer: "Liam O'Connor", total: 179.50, status: "Delivered", itemsCount: 1, timestamp: "3 hours ago" }
  ]
};

/**
 * Simulates an authentic database query with real I/O latency (150ms - 220ms).
 */
async function queryDatabase(resourcePath, params = {}) {
  const startTime = Date.now();
  totalDbQueries++;

  // Realistic DB latency jitter (160ms + random 0-60ms)
  const simulatedLatency = Math.floor(160 + Math.random() * 60);
  await new Promise((resolve) => setTimeout(resolve, simulatedLatency));

  let data = null;

  if (resourcePath === "/api/products" || resourcePath === "/products") {
    data = MOCK_DB.products;
  } else if (resourcePath.startsWith("/api/products/") || resourcePath.startsWith("/products/")) {
    const id = resourcePath.split("/").pop();
    data = MOCK_DB.products.find(p => p.id === id) || { error: "Product not found", id };
  } else if (resourcePath === "/api/news" || resourcePath === "/news") {
    data = MOCK_DB.news;
  } else if (resourcePath === "/api/users" || resourcePath === "/users") {
    data = MOCK_DB.users;
  } else if (resourcePath.startsWith("/api/users/") || resourcePath.startsWith("/users/")) {
    const id = resourcePath.split("/").pop();
    data = MOCK_DB.users.find(u => u.id === id) || { error: "User not found", id };
  } else if (resourcePath === "/api/orders" || resourcePath === "/orders") {
    data = MOCK_DB.orders;
  } else {
    data = { message: "Resource fetched from primary database", resource: resourcePath, timestamp: new Date().toISOString() };
  }

  const duration = Date.now() - startTime;

  const logEntry = {
    id: totalDbQueries,
    resource: resourcePath,
    durationMs: duration,
    timestamp: new Date().toLocaleTimeString(),
    queryType: "SELECT SQL"
  };

  dbQueryLog.unshift(logEntry);
  if (dbQueryLog.length > 50) dbQueryLog.pop();

  return {
    data,
    dbLatencyMs: duration,
    queryId: totalDbQueries
  };
}

function getDbMetrics() {
  return {
    totalDbQueries,
    recentQueries: dbQueryLog.slice(0, 10)
  };
}

function resetDbMetrics() {
  totalDbQueries = 0;
  dbQueryLog.length = 0;
}

module.exports = {
  queryDatabase,
  getDbMetrics,
  resetDbMetrics,
  MOCK_DB
};
