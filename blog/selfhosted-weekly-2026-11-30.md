---
layout: post.njk
title: "Self-Hosted This Week: The Fine Print Is Coming for You — November 24–30, 2026"
date: 2026-11-30
description: "A €1 email inbox that European law won't allow, a vibe-coded self-hosted dev factory, post-quantum adoption on the rise, two billion leaked credentials, and a mainframe for the price of scrap. This week's roundup."
tags: ["selfhosted", "weekly", "homelab", "roundup", "email", "local-ai", "security", "post-quantum", "reliability", "hardware"]
author: "Bryan Moon"
canonical: "https://devhandbook.io/blog/selfhosted-weekly-2026-11-30"
---

Last week the story was vendors quietly rewriting the deal — a backup company changing its privacy terms, a garage door that wouldn't stop phoning home. This week the fine print got even more literal. The top story on Hacker News wasn't a flashy new tool; it was a solo developer discovering that a *European law* makes it effectively illegal for him to sell you a €1 email inbox. Meanwhile, a self-hoster wrote up the "software development factory" he'd vibe-coded in his closet, Cloudflare showed post-quantum encryption quietly crossing into the mainstream, and a couple billion credentials surfaced in a publicly accessible database.

The thread running through all of it: **self-hosting is no longer just a technical decision. It's a legal, operational, and security one — and the parts you can't control are getting bigger.** The tools kept shipping, but this week the community was grappling with the world *around* the tools: regulators, key exchange, credential leaks, and the eternal question of whether your failover will actually work when you need it.

Here's what caught my eye from November 24–30, 2026.

---

## 1. Why I Can't Sell You a €1 Email Inbox — the Week's Defining Story

**What it is:** [Jannis Fedoruk-Betschki's essay](https://www.jannis.io/why-i-cant-sell-you-a-eur1-email-inbox/) (794 points — the top HN story of the week) is the tale of a developer who built exactly what the self-hosting world keeps asking for: a dead-simple, privacy-respecting email inbox at your own domain, running on [Stalwart](https://stalw.art/) at Hetzner in Europe, for €1 a month. No tracking, no AI reading your mail, no US jurisdiction. It scored 10/10 on mail-tester. It was ready to launch. And then he found the law that stops it cold.

**Why it matters:** NIS2 — the EU's cybersecurity directive — has an exception clause that applies "regardless of their size" to "providers of publicly available electronic communications services." Thanks to a 2020 change to the European Electronic Communications Code, an email inbox now falls squarely in that category. So a one-person shop offering €1 inboxes is legally classified the same way as a national telecom — carrying the full compliance burden of a carrier, over a product whose margins would "barely cover the infrastructure." The essay is a masterclass in a hard truth: **the reason you can't easily get privacy-first email is not technical. It's regulatory.** This is why self-hosting email remains a niche skill and a labor of love rather than a product — and why the community's long-running "just run your own mail server" advice keeps colliding with reality. If you've ever wondered why there's no friendly, cheap, self-hosted email SaaS, this is your answer, written by the guy who tried.

**The takeaway:** Email is the one service where "self-hosted" and "someone else will run it for you" barely overlap — and the gap between them is filled with legislation, not software.

[**Why I can't sell you a €1 email inbox →**](https://www.jannis.io/why-i-cant-sell-you-a-eur1-email-inbox/)

---

## 2. A Self-Hosted Software Development Factory — the Local-AI Endgame

**What it is:** [Dmitry Kudryavtsev's writeup](https://kudmitry.com/articles/self-hosted-software-development-factory/) (151 points) documents the thing a lot of self-hosters have been circling for months: a dedicated machine at home, reachable over VPN, running an *army* of LLM coding agents 24/7 — what he calls a "remote, agentic, fully self-hosted, software development factory." It walks through the whole stack from the ground up: hardware, networking, virtualization, software, and the harness that keeps the agents fed and monitored.

**Why it matters:** We've spent the last several weeks tracking local AI's ascent — Inkling 2 Mini fitting real reasoning on a laptop, the endless "how do I run an agent without their cloud" posts. This article is the natural next chapter: not "can I run *a* model," but "can I run a *factory* of agents that do real work while I sleep." What makes it compelling is that it's not a vendor pitch or a hype post — it's a working person describing, with refreshing honesty, what he built and *why he's not even sure anyone will read it*. The self-hosting movement has always been about taking back the means of production; this is what that looks like when the means of production is software itself. For anyone with a spare box and a tailscale install, it's a blueprint.

**The takeaway:** The local-AI conversation has graduated from "what model fits" to "what do I do with the agents once they're running" — and the answer, increasingly, is *everything*.

[**Self-hosted software development factory →**](https://kudmitry.com/articles/self-hosted-software-development-factory/)

---

## 3. Post-Quantum Encryption Is Crossing Into the Mainstream — Quietly

**What it is:** [Cloudflare's post-quantum encryption adoption tracker](https://radar.cloudflare.com/post-quantum) (229 points) shows the fraction of traffic hitting Cloudflare that's already using post-quantum (PQ) key exchange — and the curve is no longer a flat line. It's the kind of quiet infrastructure shift that self-hosters, who run their own TLS-terminating reverse proxies and internal CAs, should be watching.

**Why it matters:** Post-quantum crypto has been a "someday" topic for years — interesting in theory, irrelevant in practice. But "someday" is arriving the way these things always do: not with a bang, but as a percentage that ticks upward while nobody's looking. For a self-hoster, the practical question is straightforward: your nginx, Caddy, Traefik, or HAProxy is terminating TLS right now. When the browsers and clients you serve start *preferring* PQ handshakes, do your proxies and libraries support them? Do your internal services that pin certs or negotiate legacy ciphers break when a PQ curve shows up in the ClientHello? This is a good week to check what TLS library version you're on and whether PQ is on your roadmap — because the upgrade path is a lot smoother when you start before it's a compliance checkbox.

**The takeaway:** Post-quantum isn't a distant apocalypse; it's a percentage that's already climbing. The time to check your reverse proxy's TLS stack is now, not when a client refuses to connect.

[**Cloudflare post-quantum adoption →**](https://radar.cloudflare.com/post-quantum)

---

## 4. Two Billion Credentials Exposed in a Public Database — the Reminder Nobody Wanted

**What it is:** [ExpressVPN's research team reported](https://www.expressvpn.com/research/2billion-credentials-exposed) (235 points) a publicly accessible database containing nearly two billion credentials — usernames, passwords, and in many cases email addresses — sitting open on the internet with no authentication required.

**Why it matters:** This is the drumbeat underneath every self-hosted service you run. If you expose anything to the internet — a Vaultwarden instance, a Nextcloud, a Gitea, a dash of `docker-compose up -d` pointed at a public IP — then you've joined a game where the other side has two billion recycled passwords to throw at it. The self-hosting community preaches unique passwords and MFA for a reason, and a leak of this scale is the annual reminder of *why*. Two billion is not a sophisticated attack; it's the raw feedstock for credential-stuffing bots that hammer every exposed login form on the planet. The self-hoster's takeaway isn't fear — it's the checklist you already know: put services behind a VPN or an auth proxy, never expose a bare admin panel, use a password manager, and turn on MFA anywhere that offers it. Boring advice, but it's boring because it works.

**The takeaway:** Every publicly exposed service you run is a target for two billion recycled passwords. Layer your auth like you mean it.

[**ExpressVPN: 2 billion credentials exposed →**](https://www.expressvpn.com/research/2billion-credentials-exposed)

---

## 5. Nvidia Is Cutting Gaming GPU Supply Again — and Local AI Feels It

**What it is:** [VideoCardz reports](https://videocardz.com/newz/nvidia-reportedly-cuts-gaming-gpu-supply-by-another-20-30-percent-for-q4) (160 points) that Nvidia is trimming gaming GPU supply by another 20–30% for Q4 — on top of previous cuts — as the company keeps steering silicon toward the AI market where margins are far fatter.

**Why it matters:** The local-AI crowd and the homelab crowd are now *the same crowd*, and they're competing with data centers for the same silicon. Every self-hoster who wants to run a real LLM at home — whether it's the Inkling 2 Mini that fits in 5.4 GB or something beefier — needs a GPU, and the supply of consumer cards keeps shrinking as Nvidia reallocates wafers to enterprise accelerators. The result is the same squeeze self-hosters have felt in every hardware cycle: rising street prices, scarcity at launch, and the used market becoming the *sensible* place to shop. The practical lesson for the community is unchanged but sharpened — buy the GPU you need *when it's available*, not when you need it, because by the time your project is ready, the card may have been pulled from the channel entirely. And keep an eye on the used and workstation-card segments, which the AI datacenter market tends to ignore.

**The takeaway:** Running AI at home means competing with the cloud for GPUs — and the cloud is winning the allocation battle. Plan your hardware purchases accordingly.

[**Nvidia reportedly cuts gaming GPU supply again →**](https://videocardz.com/newz/nvidia-reportedly-cuts-gaming-gpu-supply-by-another-20-30-percent-for-q4)

---

## 6. A Working IBM Power 795 for the Price of Scrap — the Homelab's Favorite Kind of Madness

**What it is:** [The top post on r/homelab this week](https://www.reddit.com/gallery/1y8kt95) (896 points) asked the question every homelabber secretly dreams of being asked: there's a *working* IBM Power 795 — a machine that cost six figures when new — available nearby for the price of scrap metal. Should they take it?

**Why it matters:** This is the homelab id at its purest. The thread is a 277-comment debate between the two warring instincts every self-hoster knows: the rational voice ("it'll draw four kilowatts, need a dedicated circuit, weigh as much as a car, and run an architecture your software doesn't target") and the siren song ("but it's a *mainframe*, and it's *cheap*"). The Power 795 is a POWER7-era enterprise box — genuinely impressive, genuinely obsolete, and genuinely the kind of thing that turns a spare bedroom into a data center. It's the sort of post that doesn't produce a tool you can download, but it captures *why* people do this at all: the pull of big, serious, weird iron that was never meant for a basement. The thread's collective wisdom (don't do it, but everyone secretly wants to) is a perfect little portrait of the community.

**The takeaway:** Homelabbing isn't always rational — and the best threads are the ones where the community talks itself out of (and into) terrible, wonderful ideas in equal measure.

[**The IBM Power 795 thread →**](https://www.reddit.com/gallery/1y8kt95)

---

## 7. If You Want Failover to Work, Use It Often — Reliability's Dirty Secret

**What it is:** [Benjamin Cane's note](https://bencane.com/posts/2026-11-25-failover-often/) (385 points) is short and sharp: your failover is only as good as the last time you *tested* it. A warm standby that "looks ready" can be quietly rotting — stale database connections, expired credentials, drift from the primary — while its health checks keep cheerfully reporting green.

**Why it matters:** This is the self-hosting version of the backup rule ("your backups are only as good as your last restore"), applied to the whole stack. Homelabbers love building redundancy — a second Proxmox node, a failover WireGuard endpoint, a spare Pi running Pi-hole — but redundancy you never exercise is just *two* things that can break instead of one. Cane's argument is that failover shouldn't be an emergency procedure; it should be part of normal operations, run often enough that the failure mode surfaces *before* it matters. For a community that runs critical-but-amateur infrastructure (the router, the DNS, the NAS everyone's photos live on), the message lands hard: **a standby you haven't failed over to this month isn't a safety net, it's a liability wearing a costume.**

**The takeaway:** Redundancy is a verb. If you haven't failed over recently, you don't actually have failover — you have a hope.

[**If you want failover to work, use it often →**](https://bencane.com/posts/2026-11-25-failover-often/)

---

## Honorable Mentions

- **Safebucket v0.9.0** (89 pts) — the [self-hosted file-sharing app](https://github.com/SafeBucket/Safebucket) added file versions, comments, and OIDC admin roles; a quietly maturing drop-in for the file-transfer crowd.
- **Cacti "4HTTP2SHELL"** — a [vulnerability advisory for Cacti up to 1.2.31](https://github.com/Cacti/cacti/security/advisories/GHSA-pj74-g6p9-rv8j); if you run it for network graphing and use the guest account for a wallboard, disable it and patch now.
- **Inkling 2 Mini at 513 tok/s** — a [r/selfhosted post](https://www.reddit.com/r/selfhosted/comments/1y8m3dn/) broke down optimizing last week's local-AI star to 513 tokens/sec on a single RTX 5090 — a 1.4x speedup for anyone running it at home.
- **AutoZone recycles UPS batteries** (216 pts) — [r/homelab discovered](https://www.reddit.com/r/homelab/comments/1y8j938/) AutoZone gives store credit for recycling dead UPS batteries, turning a disposal chore into a discount.
- **HDD spin-down debate** (61 pts) — the [eternal r/homelab argument](https://www.reddit.com/r/homelab/comments/1y8hiww/) over spinning drives down at night versus running 24/7 got a fresh, well-argued round.

---

## Closing Thought

Last week I wrote that ownership is maintenance — that you don't self-host once and win, you self-host continuously. This week sharpened that into something more specific: **the fine print is coming for you, and it's coming from every direction.**

A developer can't sell you a €1 inbox because of a legal definition most people have never heard of. Nvidia can quietly reallocate the GPU you wanted to a data center. Two billion credentials are floating around waiting to be stuffed into your login form. Post-quantum crypto is climbing toward a percentage that'll one day be a requirement. And the failover you built but never tested is waiting to fail exactly when you need it. None of this is a reason to give up — it's the opposite. It's the reason the self-hosted community keeps doing what it does: because the alternatives keep demonstrating, week after week, that *someone else's infrastructure* means *someone else's terms, someone else's priorities, and someone else's fine print*.

The tools this week were a reminder that the hard part of self-hosting was never the software. The software is the easy part — it ships, it improves, it gets faster (513 tok/s on one card!). The hard part is everything *around* it: the law, the supply chain, the security model, the discipline to actually test your redundancy. That's the job. And it's a job that, this week more than most, felt worth doing.

What fine print did *you* run into this week? Drop a comment — I read every one.

---

_This is a weekly series covering trending self-hosted projects, homelab tools, and open-source infrastructure. Subscribe via RSS or follow devhandbook.io for more._
