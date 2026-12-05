const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const { timingSafeEqual } = require("node:crypto");

const DataSchema = new mongoose.Schema({
  device_id: String,
  voice: Number,
  face: Number,
  session: Number,
  timestamp: { type: Date, default: Date.now },
});
const Data = mongoose.model("Data", DataSchema);

function createApp({ model = Data, deviceKeys = {}, allowedOrigins = [] } = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.use(cors({ origin(origin, cb) {
    cb(null, !origin || allowedOrigins.includes(origin));
  }}));
  // Bounded, per-process rate limiter. A shared gateway is needed for multi-instance deployment.
  const windows = new Map();
  app.use("/api", (req, res, next) => {
    if (req.method === "OPTIONS") return next();
    const now = Date.now();
    const ip = req.ip;
    let entry = windows.get(ip);
    if (!entry || entry.until <= now) {
      if (windows.size >= 10000) {
        for (const [id, state] of windows) {
          if (state.until <= now) windows.delete(id);
        }
        if (windows.size >= 10000 && !windows.has(ip)) {
          return res.status(503).json({ error: "Temporarily unavailable" });
        }
      }
      entry = { count: 0, until: now + 60000 };
      windows.set(ip, entry);
    }
    if (++entry.count > 120) {
      res.set("Retry-After", String(Math.ceil((entry.until - now) / 1000)));
      return res.status(429).json({ error: "Too many requests" });
    }
    next();
  });
  app.use(express.json({ limit: "16kb" }));
  const validId = value => typeof value === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(value);
  const authenticate = (req, res, next) => {
    const id = req.params.device_id ?? req.body?.device_id;
    if (!validId(id)) return res.status(400).json({ error: "Invalid device_id" });
    const key = Object.hasOwn(deviceKeys, id) ? deviceKeys[id] : undefined;
    const header = req.get("authorization") || "";
    const supplied = Buffer.from(header.startsWith("Bearer ") ? header.slice(7) : "");
    const expected = Buffer.from(typeof key === "string" ? key : "");
    if (expected.length < 32 || supplied.length !== expected.length ||
        !timingSafeEqual(supplied, expected)) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    req.deviceId = id;
    next();
  };
  app.post("/api/data", authenticate, async (req, res) => {
    const { voice, face, session } = req.body;
    if (![voice, face, session].every(v => typeof v === "number" && Number.isFinite(v))) {
      return res.status(400).json({ error: "Invalid observation" });
    }
    try {
      await new model({ device_id: req.deviceId, voice, face, session }).save();
      res.json({ success: true });
    } catch {
      res.status(500).json({ error: "Unable to store observation" });
    }
  });
  app.get("/api/dashboard/:device_id", authenticate, async (req, res) => {
    try {
      res.json(await model.find({ device_id: req.deviceId }).sort({ timestamp: -1 }).limit(100));
    } catch {
      res.status(500).json({ error: "Unable to retrieve observations" });
    }
  });
  app.use((err, req, res, next) => {
    if (err.type === "entity.too.large") return res.status(413).json({ error: "Request too large" });
    if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON" });
    res.status(500).json({ error: "Internal server error" });
  });
  return app;
}

async function start() {
  const deviceKeys = JSON.parse(process.env.DEVICE_KEYS_JSON || "{}");
  if (!deviceKeys || typeof deviceKeys !== "object" || Array.isArray(deviceKeys) ||
      !Object.keys(deviceKeys).length || Object.values(deviceKeys).some(k => typeof k !== "string" || k.length < 32) ||
      new Set(Object.values(deviceKeys)).size !== Object.keys(deviceKeys).length) {
    throw new Error("Configure distinct device credentials before starting");
  }
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI required");
  await mongoose.connect(process.env.MONGODB_URI);
  createApp({ deviceKeys, allowedOrigins: (process.env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean) })
    .listen(process.env.PORT || 5000, process.env.HOST || "127.0.0.1");
}
if (require.main === module) start().catch(() => {
  console.error("Backend startup failed; check configuration and database connectivity");
  process.exitCode = 1;
});
module.exports = { createApp };
