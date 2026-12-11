---
layout: post.njk
title: "A Read-Only Proxmox MCP Server: Give Your AI Eyes on the Cluster (No Keys to the Castle)"
date: 2026-12-11
description: "A hands-on, working read-only MCP server for Proxmox VE — seven GET-only tools that let Claude Code, Cursor, or OpenClaw inspect your cluster (nodes, containers, VMs, status, config) without a single write operation. Token-scoped, privsep=0, open source."
tags: ["mcp", "model-context-protocol", "proxmox", "proxmox-ve", "homelab", "self-hosting", "read-only", "ai", "claude-code", "cursor", "security", "lxc", "virtualization"]
author: "Bryan Moon"
canonical: "https://devhandbook.io/blog/2026-12-11-proxmox-mcp-server-read-only/"
affiliate: false
cta: true
---

Last month I wrote about the [read-only MCP pattern](/blog/2026-11-03-read-only-mcp-pattern-homelab/) — the idea that the safest MCP server is one whose *worst possible outcome* is telling you a service is down. No tokens, no writes, no SSH. I've been running that pattern against my own homelab ever since.

This post is the next layer down the stack. Instead of HTTP health probes, I wanted to point an agent directly at **Proxmox** — the thing that actually runs all 16 containers on my rack. And I wanted it read-only by construction, not read-only by convention.

Here's what I built, why it's shaped the way it is, and the code so you can run it against your own cluster in about fifteen minutes.

## The problem: most Proxmox MCP servers hand over root

Search "Proxmox MCP" and you'll find a handful of servers. Almost all of them do the same thing: they wrap the full Proxmox API and hand the agent *every* capability — start, stop, reboot, delete, snapshot, template, migrate. One wrong hallucination and your Plex container is gone.

That's a real risk, not a theoretical one. The reason people reach for an MCP server in the first place is *convenience* — "let me ask my agent what's running." But the moment you give it write access for convenience, you've given it write access for everything, and the agent doesn't distinguish "inspect" from "destroy" unless the *schema* forces it to.

So the schema forces it to.

## The design: GET-only, token-scoped, privsep=0

My server — [`devhandbook-proxmox-mcp`](https://github.com/Bryanmoon19/devhandbook-proxmox-mcp) — exposes exactly seven tools, and every single one is a `GET`:

| Tool                | What it does                                                  |
| ------------------- | ------------------------------------------------------------- |
| `list_nodes`        | Every node in the cluster: status, CPU, memory, local flag.    |
| `cluster_resources` | All VMs + containers: type, vmid, name, node, status, cpu/mem/disk/uptime/tags. |
| `list_containers`   | All LXC containers on a node.                                 |
| `list_vms`          | All QEMU/KVM VMs on a node.                                   |
| `node_status`       | One node's CPU, memory, swap, loadavg, rootfs, Proxmox version. |
| `container_status`  | One container's live status + net I/O.                        |
| `container_config`  | One container's config — hostname, cores, memory, disks, bind-mounts. |

No `start`. No `stop`. No `delete`. No `snapshot`. No `create`. The tool list *is* the policy. An agent physically cannot issue a write against your cluster through this server because there's no method that maps to one.

The second half of the defense is **auth**, and it matters just as much. The server doesn't take your root password. It takes a **scoped API token** created with `privsep=0`:

```bash
# On the PVE host, as root:
pveum user token add root@pam devhandbook-mcp --privsep 0 --comment "Read-only MCP server"
pveum acl modify / --roles PVEAuditor --users root@pam!devhandbook-mcp
```

`privsep=0` is the subtle part. Normally an API token *inherits* the permissions of the user it's created under — so a token under `root@pam` would inherit root's full god-mode. `privsep=0` flips that off: the token's permissions are *only* what you explicitly grant it, which here is `PVEAuditor`, Proxmox's built-in read-only role. Everything in `/` — nodes, storage, VMs — but no `Sys.Modify`, no `VM.PowerMgmt`, no writes of any kind.

That's two independent layers that both fail *closed*: the schema has no writes, and even if it did, the token has no permission to perform them.

## The code (the interesting bits)

The server is a thin stdio MCP server in Node, using the official `@modelcontextprotocol/sdk`. The whole thing is a few hundred lines. The core is a single `pveGet` helper:

```javascript
async function pveGet(path) {
  const res = await fetch(`${HOST}${path}`, {
    headers: { Authorization: `PVEAPIToken=${TOKEN_ID}=${TOKEN_SECRET}`, Accept: "application/json" },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Proxmox API error (${path}): ${data.message}`);
  return data.data ?? data;
}
```

Every tool just calls that with a different path. `cluster_resources` hits `/api2/json/cluster/resources?type=vm`, `container_config` hits `/nodes/{node}/lxc/{vmid}/config`, and so on. There's no other code path to the cluster — no SSH, no `pvesh` exec, no shell-out. If it isn't a `GET` through `pveGet`, it doesn't exist.

Two things worth calling out that bit me while building it:

**1. Node's `fetch` doesn't take a Node `https.Agent`.** Proxmox uses self-signed certs by default, so my first instinct was to pass `rejectUnauthorized: false` via a custom agent. Undici (Node's built-in fetch) silently ignores a Node `https.Agent` — the request just fails with "fetch failed". The fix is `NODE_TLS_REJECT_UNAUTHORIZED=0` set once at startup, scoped to this process, and *only* when the user opts out of TLS verification (their own homelab, their own cert). If you run this against a Proxmox behind a real cert, leave verification on.

**2. The token secret is not the password.** When you run `pveum user token add`, it prints a `value` field — a UUID like `1a2b3c4d-5678-90ab-cdef-1234567890ab`. *That* is the secret. A common gotcha is pasting your root password into `PROXMOX_TOKEN_SECRET`, which fails every time. The secret is the UUID, not your login password.

## Wiring it into Claude Code / OpenClaw

It's stdio, so any MCP client works. For Claude Desktop:

```json
{
  "mcpServers": {
    "devhandbook-proxmox": {
      "command": "node",
      "args": ["/absolute/path/to/proxmox-mcp/index.js"],
      "env": {
        "PROXMOX_HOST": "https://192.168.7.134:8006",
        "PROXMOX_TOKEN_ID": "root@pam!devhandbook-mcp",
        "PROXMOX_TOKEN_SECRET": "1a2b3c4d-5678-90ab-cdef-1234567890ab",
        "PROXMOX_VERIFY_TLS": "false"
      }
    }
  }
}
```

Then the conversation is exactly what you'd hope for:

> "What's running on my cluster?"
> `cluster_resources()` → 20 resources, 8 running, 12 stopped, with names and tags.
> "How much RAM is teslamate using?"
> `container_status(node='venus', vmid=1002)` → 267 MB of its 1 GB.
> "Is mediatools still bind-mounting the NAS?"
> `container_config(node='venus', vmid=1003)` → yes, `mp0` is still there.

Read-only, every one of them.

## Why this matters more than the tool itself

I'll be honest about the framing, because it's the whole point of the post. This isn't a product, and it isn't meant to be a "Proxmox MCP server" in competition with the other five on GitHub. It's a **pattern demo** — the same read-only-by-construction idea from last month's post, now applied to the virtualization layer instead of HTTP health checks.

The reason I keep coming back to this is that MCP's security story is still catching up to its adoption. Last August I wrote that [MCP servers are your new attack surface](/blog/2026-08-16-mcp-servers-attack-surface/) — 21,000+ exposed servers and "no MCP output is safe." The response I've settled on isn't a clever firewall or a sandbox. It's **capability minimization**: make the tool's surface so small that there's nothing left to exploit.

A `GET`-only Proxmox server with a `PVEAuditor` token is that idea made concrete. The worst thing an agent can do with it is *read*. And for the 95% of things you actually want an agent to do against your homelab — "what's down, what's using memory, what changed" — reading is the entire job.

## Get it

- **Repo + code:** [github.com/Bryanmoon19/devhandbook-proxmox-mcp](https://github.com/Bryanmoon19/devhandbook-proxmox-mcp) — MIT licensed, `npm install`, `node index.js`.
- **Sibling server:** if you want the same read-only treatment for market data, [devhandbook-finance-mcp](https://github.com/Bryanmoon19/devhandbook-finance-mcp) does quotes and SEC filings the same way.

If you run it against your own cluster, set the token up with `privsep=0` and `PVEAuditor` — *not* a root-derived token — and let me know how the "what's running?" conversation goes.
