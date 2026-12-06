# devhandbook-finance-mcp

A **finance-aware MCP server** for local LLMs. Exposes market data to any MCP client
(Claude Desktop, Cursor, Ollama-backed agents, OpenClaw, etc.) — fully self-hostable,
**no API key required**.

No third-party cloud, no secrets: it reads Yahoo Finance's public chart endpoint
(`v8/finance/chart`) which is stable and does not require auth, plus the SEC's
public EDGAR API (`data.sec.gov`) which requires only a descriptive User-Agent
(no API key). This is the "finance × self-hosting" building block — your
banking/market insight, on your own hardware.

## Tools

| Tool       | What it does                                                          |
| ---------- | --------------------------------------------------------------------- |
| `quote`    | Live-ish quote for 1–10 tickers: price, change %, day range, volume, 52w high/low. Labels pre-market / regular / post-market / closed. |
| `history`  | Daily closes for the last N days + momentum stats (window return, % off 52w high/low, SMA20/50). |
| `search`   | Resolve a company name → ticker + exchange.                           |
| `digest`   | One-shot snapshot: S&P 500, Nasdaq, Dow, VIX, 10yr yield + a watchlist. |
| `sec_filings`   | List a company's recent SEC filings (form, date, period, accession #, primary doc, XBRL flag) from EDGAR. |
| `sec_financials` | Latest filed GAAP financials from SEC XBRL facts (revenue, net income, operating income, assets, liabilities, equity, cash). |

## Why this exists

devhandbook.io's existing `mcp-server` packages the free *developer* micro-tools
(JWT, base64, JSON, timestamp, password) for AI agents. This is the **finance** sibling:
it puts market data in-context for local agents, and is the natural monetization
on-ramp (the "finance-aware MCP for local LLMs" whitespace the R&D panel keeps
flagging). Ship the free tool first; monetize the *enriched* version later.

## Install & run

```bash
cd finance-mcp
npm install
node index.js          # starts the stdio MCP server
```

## Connect to Claude Desktop

Add to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "devhandbook-finance": {
      "command": "node",
      "args": ["/absolute/path/to/finance-mcp/index.js"]
    }
  }
}
```

## Connect to Ollama / other local agents

Any MCP client that speaks stdio JSON-RPC works. For an Ollama-backed agent, point its
MCP config at `node /absolute/path/to/finance-mcp/index.js`.

## Example

```
quote(symbols=['NVDA','MU'])
history(symbol='NVDA', range='3mo')
search(query='wells fargo')
digest(symbols=['WFC','COIN'])
sec_filings(symbol='NVDA', limit=10)
sec_financials(symbol='WFC')
```

## SEC EDGAR notes

- **No API key** — EDGAR's fair-access policy requires only a descriptive User-Agent,
  which the server sets. Respect the 10 requests/second limit by not hammering it.
- **`sec_filings`** surfaces late filings (e.g. an `NT 10-Q`) directly — useful for
  catching exactly the kind of disclosure event that moves a ticker before the
  numbers land.
- **`sec_financials`** reports *filed* figures, not live market data. "Revenue" is
  resolved with a tag-priority chain (ASC 606 → `Revenues` → interest income) plus a
  staleness filter, so banks that abandoned `Revenues` in 2020 (e.g. WFC) don't return
  a years-old number labelled "total revenue".

## Notes

- **No API key, no rate-limit plan needed** — the public chart endpoint is the same one
  the web app uses.
- **Session labelling is honest**: a quote fetched after hours is labelled
  `closed`/`post-market`, never stamped as a live price (the "stale close labelled
  live" bug class is explicitly avoided).
- Momentum stats are computed locally from daily closes; they are descriptive, not
  investment advice.

## License

MIT.
