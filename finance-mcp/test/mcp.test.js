import { test } from "node:test";
import assert from "node:assert";
import { spawn } from "node:child_process";

// End-to-end stdio JSON-RPC tests against the live server.
// These make real network calls to Yahoo Finance, so they're integration tests.

function rpcRequest(messages) {
  return new Promise((resolve, reject) => {
    const child = spawn("node", ["index.js"], { cwd: new URL("..", import.meta.url).pathname });
    let buf = "";
    child.stdout.on("data", (d) => (buf += d.toString()));
    child.stderr.on("data", () => {}); // ignore
    child.on("error", reject);
    child.on("close", () => {
      const lines = buf.split("\n").filter((l) => l.trim());
      resolve(lines.map((l) => JSON.parse(l)));
    });
    for (const m of messages) {
      child.stdin.write(JSON.stringify(m) + "\n");
    }
    child.stdin.end();
  });
}

const HANDSHAKE = [
  { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "test", version: "1.0.0" } } },
  { jsonrpc: "2.0", method: "notifications/initialized" },
];

function call(id, name, args) {
  return { jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: args } };
}

test("tools/list returns 4 tools", async () => {
  const responses = await rpcRequest([...HANDSHAKE, { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }]);
  const list = responses.find((r) => r.id === 2);
  assert.ok(list, "tools/list response present");
  const names = list.result.tools.map((t) => t.name).sort();
  assert.deepEqual(names, ["digest", "history", "quote", "search"]);
});

test("quote returns a structured quote for a valid ticker", async () => {
  const responses = await rpcRequest([...HANDSHAKE, call(2, "quote", { symbols: ["WFC"] })]);
  const res = responses.find((r) => r.id === 2);
  const [q] = JSON.parse(res.result.content[0].text);
  assert.equal(q.symbol, "WFC");
  assert.equal(typeof q.price, "number");
  assert.ok(["regular", "pre-market", "post-market", "closed"].includes(q.session));
  assert.ok(typeof q.fiftyTwoWeekHigh, "number");
});

test("quote returns an error object for a bogus ticker", async () => {
  const responses = await rpcRequest([...HANDSHAKE, call(2, "quote", { symbols: ["ZZZZZZZZZZ"] })]);
  const res = responses.find((r) => r.id === 2);
  const [q] = JSON.parse(res.result.content[0].text);
  assert.ok(q.error, "bogus ticker should produce an error field");
});

test("history returns momentum stats", async () => {
  const responses = await rpcRequest([...HANDSHAKE, call(2, "history", { symbol: "NVDA", range: "1mo" })]);
  const res = responses.find((r) => r.id === 2);
  const h = JSON.parse(res.result.content[0].text);
  assert.equal(h.symbol, "NVDA");
  assert.ok(h.tradingDays > 0);
  assert.equal(typeof h.lastClose, "number");
  assert.ok(Array.isArray(h.recentCloses));
});

test("search resolves a company name to a ticker", async () => {
  const responses = await rpcRequest([...HANDSHAKE, call(2, "search", { query: "wells fargo", limit: 5 })]);
  const res = responses.find((r) => r.id === 2);
  const results = JSON.parse(res.result.content[0].text);
  assert.ok(results.some((r) => r.symbol === "WFC"), "should find WFC");
});

test("digest returns indices and a watchlist", async () => {
  const responses = await rpcRequest([...HANDSHAKE, call(2, "digest", { symbols: ["WFC"] })]);
  const res = responses.find((r) => r.id === 2);
  const d = JSON.parse(res.result.content[0].text);
  assert.ok(Array.isArray(d.indices) && d.indices.length > 0);
  assert.ok(Array.isArray(d.watchlist) && d.watchlist.length === 1);
  assert.equal(d.watchlist[0].symbol, "WFC");
});
