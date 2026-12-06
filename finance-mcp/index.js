#!/usr/bin/env node
/**
 * devhandbook-finance-mcp — a finance-aware MCP server for local LLMs.
 *
 * Exposes market data (quotes, price history, symbol search, and a market digest)
 * to any MCP client (Claude Desktop, Cursor, Ollama-backed agents, etc.) — fully
 * self-hostable, no API key required. Data is sourced from Yahoo Finance's public
 * chart endpoint (v8/finance/chart), which is stable and does not require auth.
 *
 * Tools:
 *   - quote   : live-ish quote for one or more tickers (price, change%, 52w range,
 *               day range, volume). Labels pre/post-market vs regular session.
 *   - history : daily OHLC + volume for the last N trading days, plus simple
 *               momentum stats (N-day return, % off 52w high).
 *   - search  : resolve a company name to its ticker.
 *   - digest  : one-shot market snapshot (major indices + a configurable watchlist).
 *
 * Runs over stdio (default MCP transport). No secrets, no cloud dependency.
 * Yahoo's chart endpoint requires a browser-like User-Agent; set here by default.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36";

const server = new McpServer({
  name: "devhandbook-finance-mcp",
  version: "1.0.0",
});

// ---------- HTTP helpers ----------

async function fetchJson(url) {
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) {
    throw new Error(`Yahoo Finance returned HTTP ${res.status} for ${url}`);
  }
  return res.json();
}

// v8/finance/chart — returns a "meta" object with current quote + 52w levels.
async function fetchMeta(symbol) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`;
  const data = await fetchJson(url);
  const result = data?.chart?.result?.[0];
  if (!result) {
    throw new Error(`No data returned for symbol "${symbol}". Check the ticker.`);
  }
  return result.meta;
}

// v8/finance/chart with a longer range — returns close series for momentum.
async function fetchSeries(symbol, range = "3mo") {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=${range}`;
  const data = await fetchJson(url);
  const result = data?.chart?.result?.[0];
  if (!result) {
    throw new Error(`No history returned for symbol "${symbol}".`);
  }
  const ts = result.timestamp ?? [];
  const close = result.indicators?.quote?.[0]?.close ?? [];
  return ts.map((t, i) => ({ t: t * 1000, close: close[i] })).filter((p) => p.close != null);
}

// ---------- Session labelling (never mislabel a stale close as live) ----------

function sessionLabel(meta) {
  // meta.regularMarketTime is a unix epoch; compare to the current trading period.
  const now = Date.now() / 1000;
  const period = meta.currentTradingPeriod;
  if (!period) return "unknown";
  const pre = period.pre, reg = period.regular, post = period.post;
  if (now >= reg.start && now <= reg.end) return "regular";
  if (pre && now >= pre.start && now <= pre.end) return "pre-market";
  if (post && now >= post.start && now <= post.end) return "post-market";
  return "closed";
}

function fmt(v, digits = 2) {
  if (v == null || !Number.isFinite(v)) return null;
  return Number(v.toFixed(digits));
}

function pct(change, prev) {
  if (prev == null || !Number.isFinite(prev) || prev === 0) return null;
  return fmt((change / prev) * 100, 2);
}

// Yahoo's meta carries the authoritative change vs prior close. Do NOT recompute
// from chartPreviousClose: on a range=5d query that field is the close 5 days ago,
// which silently inflates/mis-signs the change (the "stale close labelled live" bug).
function changeFields(m) {
  const price = m.regularMarketPrice ?? m.fulldayPrice;
  const change = m.regularMarketChange ?? m.fulldayChange ?? null;
  const changePct = m.regularMarketChangePercent ?? m.fulldayChangePercent ?? null;
  return {
    price: fmt(price),
    change: fmt(change),
    changePercent: fmt(changePct),
  };
}

// ---------- Tool: quote ----------

server.registerTool(
  "quote",
  {
    title: "Get Stock Quote",
    description:
      "Fetch a quote for one or more tickers: current price, change vs prior close, day range, volume, and 52-week high/low. Labels whether the session is pre-market, regular, post-market, or closed. Example: quote(symbols=['NVDA','MU']).",
    inputSchema: {
      symbols: z.array(z.string()).min(1).max(10).describe("Ticker symbols (e.g. ['NVDA', 'WFC'])."),
    },
  },
  async ({ symbols }) => {
    const out = [];
    for (const sym of symbols.map((s) => s.trim().toUpperCase())) {
      try {
        const m = await fetchMeta(sym);
        out.push({
          symbol: m.symbol ?? sym,
          name: m.longName ?? m.shortName ?? null,
          ...changeFields(m),
          dayHigh: fmt(m.regularMarketDayHigh),
          dayLow: fmt(m.regularMarketDayLow),
          volume: m.regularMarketVolume ?? null,
          fiftyTwoWeekHigh: fmt(m.fiftyTwoWeekHigh),
          fiftyTwoWeekLow: fmt(m.fiftyTwoWeekLow),
          session: sessionLabel(m),
          currency: m.currency ?? null,
        });
      } catch (e) {
        out.push({ symbol: sym, error: e.message });
      }
    }
    return { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] };
  }
);

// ---------- Tool: history ----------

server.registerTool(
  "history",
  {
    title: "Price History & Momentum",
    description:
      "Daily close prices for the last N trading days for a symbol, plus momentum stats: return over the window, distance from the 52-week high. Range can be '1mo', '3mo', '6mo', '1y'. Example: history(symbol='NVDA', range='3mo').",
    inputSchema: {
      symbol: z.string().describe("Ticker symbol."),
      range: z.enum(["1mo", "3mo", "6mo", "1y"]).default("3mo").describe("Lookback window."),
    },
  },
  async ({ symbol, range }) => {
    const sym = symbol.trim().toUpperCase();
    try {
      const [series, meta] = await Promise.all([fetchSeries(sym, range), fetchMeta(sym)]);
      const closes = series.map((p) => p.close);
      const last = closes[closes.length - 1];
      const first = closes[0];
      const windowReturn = first != null && last != null ? pct(last - first, first) : null;
      const offHigh = meta.fiftyTwoWeekHigh != null && last != null
        ? pct(last - meta.fiftyTwoWeekHigh, meta.fiftyTwoWeekHigh) : null;
      const offLow = meta.fiftyTwoWeekLow != null && last != null
        ? pct(last - meta.fiftyTwoWeekLow, meta.fiftyTwoWeekLow) : null;
      // Simple moving averages (20/50 when enough data)
      const sma = (n) => closes.length >= n ? fmt(closes.slice(-n).reduce((a, b) => a + b, 0) / n) : null;
      const result = {
        symbol: sym,
        name: meta.longName ?? meta.shortName ?? null,
        range,
        tradingDays: series.length,
        lastClose: fmt(last),
        windowReturnPercent: windowReturn,
        fiftyTwoWeekHigh: fmt(meta.fiftyTwoWeekHigh),
        fiftyTwoWeekLow: fmt(meta.fiftyTwoWeekLow),
        percentOffHigh: offHigh,
        percentAboveLow: offLow,
        sma20: sma(20),
        sma50: sma(50),
        recentCloses: series.slice(-10).map((p) => ({ date: new Date(p.t).toISOString().slice(0, 10), close: fmt(p.close) })),
      };
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (e) {
      return { content: [{ type: "text", text: JSON.stringify({ symbol: sym, error: e.message }, null, 2) }], isError: true };
    }
  }
);

// ---------- Tool: search ----------

server.registerTool(
  "search",
  {
    title: "Find Ticker Symbol",
    description:
      "Resolve a company name (or partial name) to its ticker symbol and exchange. Example: search(query='wells fargo').",
    inputSchema: {
      query: z.string().min(1).describe("Company name or partial name."),
      limit: z.number().int().min(1).max(10).default(5).describe("Max results."),
    },
  },
  async ({ query, limit }) => {
    try {
      const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(query)}&quotesCount=${limit}&newsCount=0`;
      const data = await fetchJson(url);
      const quotes = (data.quotes ?? [])
        .filter((q) => q.quoteType === "EQUITY" || q.quoteType === "ETF")
        .slice(0, limit)
        .map((q) => ({
          symbol: q.symbol,
          name: q.longname ?? q.shortname,
          exchange: q.exchDisp ?? q.exchange,
          type: q.quoteType,
        }));
      return { content: [{ type: "text", text: JSON.stringify(quotes, null, 2) }] };
    } catch (e) {
      return { content: [{ type: "text", text: JSON.stringify({ error: e.message }, null, 2) }], isError: true };
    }
  }
);

// Indices (and especially ^TNX, the 10yr yield) have unreliable meta change fields
// (^TNX reports changePercent=-50). Compute change from the last two closes instead.
async function indexSnapshot(sym) {
  const [series, meta] = await Promise.all([fetchSeries(sym, "5d"), fetchMeta(sym)]);
  const closes = series.map((p) => p.close);
  const last = closes[closes.length - 1];
  const prev = closes.length >= 2 ? closes[closes.length - 2] : null;
  const change = last != null && prev != null ? last - prev : null;
  return {
    symbol: sym,
    name: meta.shortName ?? meta.longName ?? sym,
    price: fmt(last, 4),
    change: fmt(change, 4),
    changePercent: pct(change, prev),
  };
}

// ---------- Tool: digest ----------

const DIGEST_INDICES = ["^GSPC", "^IXIC", "^DJI", "^VIX", "^TNX"];
const DEFAULT_DIGEST_WATCHLIST = ["NVDA", "AMD", "MU", "AVGO", "WFC", "COIN", "TSLA"];

server.registerTool(
  "digest",
  {
    title: "Market Digest",
    description:
      "One-shot snapshot of the major US indices (S&P 500, Nasdaq, Dow, VIX, 10yr yield) plus a watchlist of tickers. Useful for a quick morning/close read. Example: digest(symbols=['NVDA','WFC','MU']).",
    inputSchema: {
      symbols: z.array(z.string()).max(20).default(DEFAULT_DIGEST_WATCHLIST).describe("Additional watchlist tickers (optional)."),
    },
  },
  async ({ symbols }) => {
    const indices = [];
    for (const sym of DIGEST_INDICES) {
      try {
        indices.push(await indexSnapshot(sym));
      } catch (e) {
        indices.push({ symbol: sym, error: e.message });
      }
    }
    const watchlist = [];
    for (const sym of symbols.map((s) => s.trim().toUpperCase()).filter(Boolean)) {
      try {
        const m = await fetchMeta(sym);
        const cf = changeFields(m);
        watchlist.push({
          symbol: sym,
          ...cf,
        });
      } catch (e) {
        watchlist.push({ symbol: sym, error: e.message });
      }
    }
    return {
      content: [{
        type: "text",
        text: JSON.stringify({ generatedAt: new Date().toISOString(), indices, watchlist }, null, 2),
      }],
    };
  }
);

// ---------- SEC EDGAR (no API key; requires a descriptive User-Agent) ----------

// SEC's fair-access policy requires a User-Agent identifying the requestor.
const SEC_UA = "devhandbook-finance-mcp/1.0 (self-hosted open-source finance tool)";

// Resolve a ticker to its SEC CIK (10-digit zero-padded) via the official
// company_tickers.json map. Fetched once and cached in-memory.
let _tickerToCik = null;
async function tickerToCik(symbol) {
  if (!_tickerToCik) {
    const url = "https://www.sec.gov/files/company_tickers.json";
    const res = await fetch(url, { headers: { "User-Agent": SEC_UA } });
    if (!res.ok) throw new Error(`SEC company_tickers returned HTTP ${res.status}`);
    const data = await res.json();
    _tickerToCik = {};
    for (const v of Object.values(data)) {
      _tickerToCik[v.ticker] = String(v.cik_str).padStart(10, "0");
    }
  }
  const cik = _tickerToCik[symbol];
  if (!cik) throw new Error(`No SEC CIK found for ticker "${symbol}".`);
  return cik;
}

// ---------- Tool: sec_filings ----------

server.registerTool(
  "sec_filings",
  {
    title: "SEC Filings",
    description:
      "List a company's most recent SEC filings (form, filing date, report period, accession number, primary document, XBRL flag) from EDGAR. Useful for spotting late filings, 8-Ks, or the latest 10-Q/10-K. Example: sec_filings(symbol='NVDA', limit=10).",
    inputSchema: {
      symbol: z.string().describe("Ticker symbol."),
      limit: z.number().int().min(1).max(30).default(10).describe("Max filings to return."),
    },
  },
  async ({ symbol, limit }) => {
    const sym = symbol.trim().toUpperCase();
    try {
      const cik = await tickerToCik(sym);
      const url = `https://data.sec.gov/submissions/CIK${cik}.json`;
      const res = await fetch(url, { headers: { "User-Agent": SEC_UA } });
      if (!res.ok) throw new Error(`EDGAR submissions returned HTTP ${res.status}`);
      const data = await res.json();
      const recent = data.filings.recent;
      const filings = [];
      for (let i = 0; i < recent.form.length && filings.length < limit; i++) {
        filings.push({
          form: recent.form[i],
          filingDate: recent.filingDate[i],
          reportDate: recent.reportDate[i],
          accessionNumber: recent.accessionNumber[i],
          primaryDocument: recent.primaryDocument[i],
          isXBRL: recent.isXBRL[i] === 1,
        });
      }
      return {
        content: [{
          type: "text",
          text: JSON.stringify({ symbol: sym, cik, name: data.name, filings }, null, 2),
        }],
      };
    } catch (e) {
      return { content: [{ type: "text", text: JSON.stringify({ symbol: sym, error: e.message }, null, 2) }], isError: true };
    }
  }
);

// ---------- Tool: sec_financials ----------

// "Revenue" is reported under different tags depending on industry and ASC 606
// adoption. Banks (e.g. WFC) stopped filing `Revenues` in 2020 and report
// interest income + non-interest income instead; most others file
// `RevenueFromContractWithCustomerExcludingAssessedTax`. Use a priority chain so
// we never surface a stale/abandoned tag labelled as "total revenue".
const REVENUE_TAGS = [
  { tag: "RevenueFromContractWithCustomerExcludingAssessedTax", label: "Revenue (ASC 606)" },
  { tag: "Revenues", label: "Total revenue" },
  { tag: "InterestAndDividendIncomeOperating", label: "Interest & dividend income" },
];

const FINANCIAL_TAGS = {
  NetIncomeLoss: "Net income (loss)",
  OperatingIncomeLoss: "Operating income (loss)",
  GrossProfit: "Gross profit",
  Assets: "Total assets",
  Liabilities: "Total liabilities",
  StockholdersEquity: "Stockholders' equity",
  CashAndCashEquivalentsAtCarryingValue: "Cash & equivalents",
};

// Max age (days) a reported figure may lag the company's most recent reported
// period before we treat it as stale and drop it. Handles companies that switch
// tags (banks abandoning `Revenues`) without surfacing a years-old figure.
const MAX_STALENESS_DAYS = 400;
const DAY_MS = 86400000;

function latestUsd(units) {
  const usd = units?.USD;
  if (!usd || usd.length === 0) return null;
  return usd.reduce((a, b) => (b.end > a.end ? b : a));
}

function toRow(tag, label, latest) {
  return {
    label,
    value: latest.val,
    periodEnd: latest.end,
    form: latest.form,
    fiscalYear: latest.fy,
    fiscalPeriod: latest.fp,
  };
}

async function latestFinancials(symbol) {
  const cik = await tickerToCik(symbol);
  const url = `https://data.sec.gov/api/xbrl/companyfacts/CIK${cik}.json`;
  const res = await fetch(url, { headers: { "User-Agent": SEC_UA } });
  if (!res.ok) throw new Error(`EDGAR companyfacts returned HTTP ${res.status}`);
  const data = await res.json();
  const facts = data.facts["us-gaap"] ?? {};

  // Reference period = the most recent period end across the balance-sheet
  // tags (these are consistently filed, unlike revenue).
  let refEnd = null;
  for (const tag of ["NetIncomeLoss", "Assets", "Liabilities", "StockholdersEquity"]) {
    const latest = latestUsd(facts[tag]?.units);
    if (latest && (!refEnd || latest.end > refEnd)) refEnd = latest.end;
  }

  const isFresh = (latest) => {
    if (!latest || !refEnd) return false;
    const ageMs = new Date(refEnd) - new Date(latest.end);
    return ageMs >= 0 && ageMs <= MAX_STALENESS_DAYS * DAY_MS;
  };

  const out = {};

  // Revenue: pick the fresh tag whose period end is CLOSEST to the reference
  // period (most current). A fixed priority order is wrong for banks: JPM files
  // `Revenues` only annually (FY), so `Revenues` would win over the fresher
  // quarterly `InterestAndDividendIncomeOperating` and mix FY revenue with Q3
  // net income. Closest-to-ref avoids that.
  let bestRevenue = null;
  for (const { tag, label } of REVENUE_TAGS) {
    const latest = latestUsd(facts[tag]?.units);
    if (!isFresh(latest)) continue;
    const ageMs = new Date(refEnd) - new Date(latest.end);
    if (!bestRevenue || ageMs < bestRevenue.ageMs) {
      bestRevenue = { ageMs, row: toRow(tag, label, latest) };
    }
  }
  if (bestRevenue) out.revenue = bestRevenue.row;

  for (const [tag, label] of Object.entries(FINANCIAL_TAGS)) {
    const latest = latestUsd(facts[tag]?.units);
    if (isFresh(latest)) out[tag] = toRow(tag, label, latest);
  }

  return out;
}

server.registerTool(
  "sec_financials",
  {
    title: "SEC Financials",
    description:
      "Latest reported GAAP financials from SEC XBRL company facts (revenue, net income, operating income, gross profit, assets, liabilities, equity, cash). Sourced from EDGAR, so it reflects filed figures (not live market data). Example: sec_financials(symbol='NVDA').",
    inputSchema: {
      symbol: z.string().describe("Ticker symbol."),
    },
  },
  async ({ symbol }) => {
    const sym = symbol.trim().toUpperCase();
    try {
      const financials = await latestFinancials(sym);
      return {
        content: [{
          type: "text",
          text: JSON.stringify({ symbol: sym, financials }, null, 2),
        }],
      };
    } catch (e) {
      return { content: [{ type: "text", text: JSON.stringify({ symbol: sym, error: e.message }, null, 2) }], isError: true };
    }
  }
);

// ---------- Boot ----------

const transport = new StdioServerTransport();
await server.connect(transport);
