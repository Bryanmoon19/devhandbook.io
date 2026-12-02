---
layout: post.njk
title: "Self-Host Your Own Bluesky: Run a PDS and Own Your Social Graph"
date: 2026-12-02
description: "Bluesky isn't one server — it's an open protocol. Here's how to run your own Personal Data Server (PDS), federate with the real network, and own your handle, your posts, and your data on your own hardware."
tags: ["self-hosting", "bluesky", "atproto", "pds", "federation", "sovereignty", "homelab", "docker", "social-media"]
author: "Bryan Moon"
canonical: "https://devhandbook.io/blog/2026-12-02-self-host-bluesky-pds-guide/"
---

If you've spent any time self-hosting, you already know the pattern: a service gets popular, quietly tightens its grip, and one day you realize your data lives on someone else's box under someone else's rules. We've covered de-Googling, auditing your Cloudflare dependency, and taking back your email. But there's one thing most of us still haven't reclaimed — and it's the thing we check fifty times a day.

Our social graph.

Here's what most people don't realize about Bluesky: **it isn't a walled garden.** Under the hood it runs on the [AT Protocol](https://atproto.com/guides/overview) (the "Authenticated Transfer Protocol"), and the network is *open to federation* in a way Twitter and Instagram never were. Handles, feed generators, relays, app views, and — most importantly for us — **the server that stores your actual posts and identity, called a Personal Data Server (PDS)** — can all be run by you, on your own hardware.

This guide walks through what that actually means, what you need, and how to run your own PDS and federate with the real Bluesky network.

## What a PDS Actually Is

The mental model that makes AT Protocol click: Bluesky-the-app is just one *client* talking to the network. Your **Personal Data Server** is where your account genuinely lives — your handle, your posts, your follows, your blocks. It's the data-level infrastructure of the network, and it's the piece that's both the most valuable to own and the most practical to self-host.

The ecosystem breaks down like this (all self-hostable, with very different footprints):

| Component | What it does | Self-host difficulty |
|-----------|-------------|---------------------|
| **PDS** | Stores *your* account data and posts | 🟢 Easy — a single Docker stack |
| **Relay** | Replicates the firehose across the network | 🟠 Bandwidth-intensive |
| **AppView** | Serves the API the apps talk to | 🔴 Resource-heavy |
| **Ozone** | Moderation / labeling service | 🟠 Advanced |

Start with a PDS. It's the one that gives you real sovereignty — your posts stop living on Bluesky's servers and start living on yours — and it's genuinely approachable for a homelabber. ([The AT Protocol self-hosting docs](https://atproto.com/guides/self-hosting) cover the full stack if you want to go deeper.)

## Why Bother? (The Sovereignty Case)

Running your own PDS gives you three concrete things:

1. **Your handle is yours.** `@yourname.yourdomain.com` is backed by *your* DNS and *your* server, not a leased namespace. If Bluesky-the-company vanished tomorrow, your identity and your data are on hardware you control.
2. **Your data is portable by design.** AT Protocol's account model means you can [migrate a PDS](https://atproto.com/guides/self-hosting) from one host to another — including *off* Bluesky's own servers — without losing your account or your followers. That's the opposite of every "you can export a zip file" promise you've ever gotten.
3. **It's the logical next step** in the same trust/sovereignty stack we've been building here: self-hosted auth, self-hosted email, de-Googling, and now self-hosted identity.

The honest counterpoint: this is not "replacing Bluesky." You're *joining* the Bluesky network on your own terms — the app, other people's feeds, and discovery all still work. You're just changing who holds the keys to your part of it.

## What You Need

The official PDS is refreshingly modest on requirements. From the [official PDS repo](https://github.com/bluesky-social/pds):

- **A public IPv4 address** — a VPS (DigitalOcean, Vultr, Hetzner) or a homelab box with a routed public IP
- **A public DNS name** you control
- **Ports 80 and 443 open inbound** (80 is only used for TLS certificate verification; Caddy — bundled in the compose file — handles the redirect and certs for you)
- **A dedicated box:** the install script assumes a fresh server *not* already running a web server on 80/443

**Sizing guidance** (official recommendations): Ubuntu 24.04, **1 GB RAM, 1 core, 20 GB SSD**, supporting 1–20 users. It runs on both `amd64` and `arm64`, so a modest ARM VPS works fine. That's about as light as a production social server gets.

One security note the docs call out explicitly: **restrict inbound SSH (port 22) to your own IP.** You're about to put a public-facing service on the internet — lock the door first.

## Step 1 — DNS

Create two records pointing at your server's public IP:

| Name | Type | Value |
|------|------|-------|
| `example.com` | `A` | your server IP |
| `*.example.com` | `A` | your server IP |

The **wildcard is required** if you want to allow creating new accounts on your PDS (each handle gets a subdomain). TTL of ~600 is fine.

Verify with something like [dnschecker.org](https://dnschecker.org/) that both `example.com` and a random `test123.example.com` resolve to your IP before you proceed.

## Step 2 — Install

The official installer is a one-liner. On your fresh server:

```bash
curl https://raw.githubusercontent.com/bluesky-social/pds/main/installer.sh > installer.sh
sudo bash installer.sh
```

The script is interactive — it'll ask for your public DNS address, an admin email, and walk you through creating your first account (using a handle like `account.your-domain.net`). On success you'll get output confirming the service, the `pdsadmin` command, the firewall ports, and — most importantly — your new **DID** (your permanent `did:plc:...` identifier) and password.

> **Save the password immediately.** It is not displayed again.

The stack runs as a systemd-managed Docker service. Check it with:

```bash
sudo systemctl status pds
sudo docker logs -f pds
```

## Step 3 — Verify It's Actually Federating

Two checks, in order:

**Healthcheck** — hit the XRPC health endpoint:

```bash
curl https://your-domain.net/xrpc/_health
# → {"version":"0.2.2-beta.2"}
```

**WebSockets** — this is the one people skip, and it's the one that determines whether the rest of the network can actually *receive* your posts. The firehose subscription endpoint needs to handshake:

```bash
wsdump "wss://example.com/xrpc/com.atproto.sync.subscribeRepos?cursor=0"
```

> The official docs are blunt here: the most common failure is people trying to swap the bundled Caddy for Nginx/Apache and breaking TLS, WebSockets, or virtual-host routing. **Don't re-engineer the reverse proxy on day one.** The included Caddy config does the right thing out of the box.

## Step 4 — Accounts, Invites, and SMTP

**Create accounts** with the bundled `goat` admin CLI:

```bash
docker exec pds goat pds admin account create \
  --handle newuser.pds.net \
  --email new-user@email.com \
  --password 'your-password'
```

**Invite codes** (if you want to gate signups) come from the same tool:

```bash
docker exec pds goat pds admin create-invites
```

**SMTP** is required for email verification. The docs recommend [Resend](https://resend.com/) or [SendGrid](https://sendgrid.com/) as the low-friction path — add these to `/pds/pds.env`:

```
PDS_EMAIL_SMTP_URL=smtps://resend:<api key>@smtp.resend.com:465/
PDS_EMAIL_FROM_ADDRESS=admin@your.domain
```

Then `systemctl restart pds`. (If your SMTP credentials contain special characters, they need to be [percent-encoded](https://en.wikipedia.org/wiki/Percent-encoding) — a common silent failure.)

## Step 5 — Monitoring & Maintenance

The repo ships an optional, self-contained **Prometheus + Grafana + node_exporter** stack in its `monitoring/` directory, wired up via OpenTelemetry. It binds to `127.0.0.1`, so you reach Grafana over an SSH tunnel rather than opening another public port:

```bash
curl -sL https://github.com/bluesky-social/pds/archive/refs/heads/main.tar.gz \
  | tar xz --strip-components=1 pds-main/monitoring
cd monitoring && docker compose up --detach
```

**Updates** are handled by [watchtower](https://github.com/nicholas-fedor/watchtower) automatically, or manually via `pdsadmin`. Logs go to stdout by default (see `docker logs pds`), but you can redirect to a file with `LOG_DESTINATION=/pds/pds.log`.

## If You Already Have a Bluesky Account

The migration story is genuinely one of the best reasons to care: you can move an *existing* account — including one hosted on Bluesky's own servers — to your own PDS, keeping your handle, posts, and followers. The flow (account migration + updating your handle's DNS) is covered in the [official docs](https://atproto.com/guides/self-hosting). If you ever need to change your PDS's domain name, you'll update each account's PLC entry (tools like `boat` help), repoint DNS, and edit `pds.env`.

## The Bottom Line

Bluesky is the rare "social network" where the self-hosting pitch isn't a workaround or a hostile fork — it's the *designed* architecture. Running a PDS costs you a $5/mo VPS and an evening, and in exchange you own the one account you use more than any other.

If you've already de-Googled, audited your Cloudflare surface, and taken your email back, this is the next box to tick. Not because Bluesky is going anywhere — but because **you shouldn't have to bet on that.**

---

*Sources: the [AT Protocol self-hosting docs](https://atproto.com/guides/self-hosting) and the official [bluesky-social/pds](https://github.com/bluesky-social/pds) repository. Verified against the live README at time of writing.*
