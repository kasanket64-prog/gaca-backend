const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../server");
const key = "a".repeat(32);
const other = "b".repeat(32);

test("device API authorization and validation", async () => {
  const records = [];
  class Model {
    constructor(value) { this.value = value; }
    async save() { records.push(this.value); }
    static find(filter) {
      return { sort() { return this; }, limit(n) {
        return Promise.resolve(records.filter(r => r.device_id === filter.device_id).slice(0, n));
      }};
    }
  }
  const server = createApp({ model: Model, deviceKeys: { alpha: key, beta: other } }).listen(0, "127.0.0.1");
  try {
    await new Promise(resolve => server.once("listening", resolve));
    const base = "http://127.0.0.1:" + server.address().port;
    const send = (body, token) => fetch(base + "/api/data", {
      method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) },
      body: JSON.stringify(body)
    });
    const sample = { device_id: "alpha", voice: 1, face: 0, session: 1 };
    assert.equal((await send(sample)).status, 401);
    assert.equal((await send(sample, other)).status, 401);
    assert.equal((await send({ ...sample, voice: "1" }, key)).status, 400);
    assert.equal((await send({ ...sample, extra: "ignored" }, key)).status, 200);
    assert.deepEqual(records, [sample]);
    assert.equal((await fetch(base + "/api/dashboard/alpha", { headers: { authorization: "Bearer " + other } })).status, 401);
    const result = await fetch(base + "/api/dashboard/alpha", { headers: { authorization: "Bearer " + key } });
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), [sample]);
    assert.equal((await send({ ...sample, extra: "x".repeat(20000) }, key)).status, 413);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});

test("rate limiter rejects excessive API requests", async () => {
  const server = createApp({ deviceKeys: { alpha: key } }).listen(0, "127.0.0.1");
  try {
    if (!server.listening) await new Promise(resolve => server.once("listening", resolve));
    const url = "http://127.0.0.1:" + server.address().port + "/api/dashboard/alpha";
    for (let i = 0; i < 120; i++) {
      const response = await fetch(url);
      assert.equal(response.status, 401);
      await response.text();
    }
    const response = await fetch(url);
    assert.equal(response.status, 429);
    assert.ok(Number(response.headers.get("retry-after")) > 0);
    await response.text();
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});
