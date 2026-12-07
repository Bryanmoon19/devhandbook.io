---
layout: post.njk
title: "Claude Just Shipped Personal Finance. Here's the Self-Hosted Version — and the One Thing I Won't Let an Agent Do"
date: 2026-12-07
description: "Anthropic launched 'Personal Finance in Claude' (215 points on HN). The self-hosted alternatives are already exploding — open-net-worth hit 951 stars, hermes-finance ships read-only guardrails. I'm a banker by day; here's my take on the trust layer that actually matters, and a no-API-key MCP server you can run today."
tags: ["personal-finance", "self-hosting", "mcp", "finance", "ai-agent", "claude", "open-net-worth", "homelab", "banking", "edgar", "sec"]
author: "Bryan Moon"
canonical: "https://devhandbook.io/blog/2026-12-07-bankers-finance-agent-self-hosted/"
affiliate: false
cta: true
---

On December 4, Anthropic shipped "Personal Finance in Claude" — an agent that connects to your financial accounts, categorizes your spending, and reasons over your data. It hit 215 points on Hacker News in about a day.

That's a milestone, not just a feature. For the first time, a major AI lab is officially endorsing "an AI agent that touches your money." And the moment that became mainstream, the self-hosted crowd started moving fast. In the last few weeks:

- **open-net-worth** went to **951 stars** — a "self-hosted alternative to Claude and ChatGPT Personal Finance," an AI agent that manages your budget, tracks investments, and *can place trades*.
- **aurelio-finance** is at **339 stars** — net-worth and investment tracking with an AI advisor.
- **hermes-finance** is at **128 stars** — Plaid bank sync with agent tools that *stay read-only unless you approve a change*.

I work in banking by day, and I run a homelab by night. So this is one of the rare places where both halves of my life overlap, and I have a strong opinion about it. This post is that opinion, plus a concrete, no-API-key building block you can run on your own hardware tonight.

## The question nobody's answering loudly enough

Every one of these tools solves the same problem differently, and the differences map onto a single question:

> **How much power do you hand the agent, and can it be revoked?**

Read the descriptions closely and you'll see the fork:

- **open-net-worth** — "can place trades." Agentic, end-to-end. The agent doesn't just *see* your money; it can *move* it.
- **hermes-finance** — "read-only unless you approve." The agent is a *reader* by default; any *write* requires an explicit human sign-off.
- **aurelio-finance** — tracking and advice, but it's a dashboard first, advisor second.

I want to be blunt about why I care about this, because it's the part the hype skips.

## What "can place trades" actually means

When a tool advertises that its agent "can place trades," that is not a feature you bolt on lightly. It's a statement about the failure surface.

An agent that can read your data and get a number wrong produces a wrong *answer*. You see it, you shrug, you move on. An agent that can place trades and gets a number wrong produces a *transaction* — real money, moved, often irreversibly, at a moment when you weren't looking.

That asymmetry is the entire ballgame. A read-only agent is a tool. A trading agent is a *principal*, and if it's wrong, you're the one who eats the loss. I don't think most people internalize that distinction before they wire one up.

This isn't paranoia — it's the same risk-control logic that governs how real institutions build systems that touch money. You separate *authorization* from *execution*. You make writes explicit, scoped, and revocable. You never let an automation move value without a human gate. That's not because the automation is evil; it's because *every* automation is eventually wrong, and you want it to be wrong in a way that doesn't cost you money.

## My read-only-by-default rule

Here's the practical version of that principle, and it's simple enough to tattoo on the inside of a terminal:

1. **The agent can read everything it needs, whenever it needs it.** Balances, transactions, positions, filings — read access is cheap and safe.
2. **The agent can write nothing by default.** No trades, no transfers, no bill payments, no "auto-fix" of a category that moves money.
3. **Every write is a human approval event.** Scoped, explicit, and logged. If you didn't approve *that specific action*, it didn't happen.
4. **Revocation is one switch.** A single flag that drops the agent back to read-only, instantly, no matter what it was mid-way through.

If a tool doesn't give you those four, it's not ready to touch your money — regardless of how many stars it has.

To be fair to the people building these: hermes-finance *gets* this. Its whole pitch is "read-only unless you approve a change." That's the right default, and it's the model I'd point people to as the reference design. open-net-worth is impressive and popular, but "can place trades" out of the box is exactly the default I'd flip off before running it against a real account.

## The building block I actually shipped

Opinions are cheap, so let me show you the concrete piece.

I've been building out a small **finance-aware MCP server** — a tool that any local LLM (Claude Desktop, Cursor, an Ollama-backed agent) can call to pull market data and SEC filings into context, **with no API key and no cloud**. It's on GitHub as part of devhandbook.io.

What it does, at a glance:

| Tool | What it returns |
| --- | --- |
| `quote` | Live-ish price, change %, day range, volume, 52-week high/low for 1–10 tickers |
| `history` | Daily closes + momentum stats (window return, % off 52w high/low, SMA20/50) |
| `search` | Company name → ticker + exchange |
| `digest` | One-shot snapshot: S&P 500, Nasdaq, Dow, VIX, 10-year yield + a watchlist |
| `sec_filings` | Recent SEC filings (form, date, period, accession #, primary document) straight from EDGAR |
| `sec_financials` | Latest filed GAAP figures (revenue, net income, operating income, assets, liabilities, equity, cash) from SEC XBRL |

Two things about this are deliberate, and they map directly onto the trust principle above:

**First, it's read-only by construction.** There is no tool in this server that moves money. There is no "trade," no "transfer," no "pay." The worst thing it can do is return a stale quote. That's the entire risk surface. If I get a number wrong, the agent gets a wrong number — not a wrong transaction.

**Second, it's primary-source.** The `sec_filings` and `sec_financials` tools don't scrape a third-party summary; they read the SEC's public EDGAR API directly. That matters if you're the kind of person who wants to *verify* what an agent told you against the actual filing, which — as a banker — is a reflex I can't turn off. (Fun payoff: the tool surfaced NVIDIA's `NT 10-Q` — the "we're going to be late" notice filed December 4 — the same weekend I was tracking it by hand. Your own tool answering "what's NVIDIA's latest filing?" from EDGAR is a satisfying little moment.)

There's no API key anywhere in the pipeline. Yahoo Finance's public chart endpoint and the SEC's EDGAR API both work without auth (EDGAR just wants a descriptive User-Agent). That means it runs fully on your own hardware — a Mac mini, a Proxmox box, whatever — with no third party in the loop seeing your queries.

## Where this is going

I think the Market Analyst framing the self-hosted crowd keeps circling is right: **MCP is becoming the user-facing control plane for homelabs.** `proxmox-mcp-server`, `mcp-unifi`, and friends have already turned "ask your agent to check your infrastructure" into a normal thing. Finance is the natural next frontier, and Claude just pulled it into the mainstream.

The whitespace — and this is the part I'll keep hammering — is the **trust layer**. The GitHub leaderboard is full of developers shipping finance agents. What's rare is a *banker's* answer to the question "how much power should this thing have, and what stops it from hurting me." That's the content I intend to keep writing, and the read-only MCP server is the first concrete artifact of it.

If you want to run it yourself:

```bash
git clone https://github.com/Bryanmoon19/devhandbook.io.git
cd devhandbook.io/finance-mcp
npm install
node index.js   # starts the stdio MCP server
```

Then point your MCP client at `node /absolute/path/to/finance-mcp/index.js`. The README has the Claude Desktop and Cursor blocks ready to paste.

**The short version:** self-hosted personal finance agents just went mainstream, and they're going to split into two camps — the ones that *can* move your money, and the ones that *can't without you*. I'm firmly in the second camp, and I'd rather build the read-only default and let the writes stay human than ship an agent that "can place trades" and hope for the best. Your money deserves at least that much.

---

*Nothing here is investment advice, and nothing in this tool trades or transfers anything. I'm a banker — my job is to know the difference between a tool that reads and a tool that acts, and this is the "reads" one.*
