---
layout: post.njk
title: "Self-Hosted This Week: The Crypto Wake-Up Call — December 1–7, 2026"
date: 2026-12-07
description: "The NSA tells everyone to move to post-quantum crypto now, AI rediscovers a weakness in the curve your VPN and SSH have used for a decade, WireGuard charts a v2, a clean-room Rust Nvidia driver lands, and open-weights models keep getting cheaper. This week's roundup."
tags: ["selfhosted", "weekly", "homelab", "roundup", "security", "post-quantum", "cryptography", "vpn", "local-ai", "gpu"]
author: "Bryan Moon"
canonical: "https://devhandbook.io/blog/selfhosted-weekly-2026-12-07"
---

Most weeks, the self-hosting news cycle is a steady drumbeat: a new tool, a new model, a new hardware deal. This week was different. This was the week the **math underneath the internet** suddenly became the story — and it started with the NSA telling everyone, in plain language, to start moving to post-quantum cryptography *now*. Within days, we learned why: AI models had rediscovered a weakness in elliptic-curve cryptography that the NSA has reportedly known about since 2015. The curve in question, Curve25519, is the one sitting inside WireGuard, SSH, Signal, and every browser you own.

That's not a vendor story or a supply-chain story. That's a *self-hosters-feel-it-first* story, because we're the ones running our own VPNs, our own SSH, our own reverse proxies and CAs. Meanwhile, Jason Donenfeld announced a path toward WireGuard v2, a clean-room Rust driver for Nvidia GPUs showed up out of nowhere, and the open-weights flood continued with two more big releases. Here's what caught my eye from December 1–7, 2026.

---

## 1. The Crypto Earthquake: NSA Says Move to Post-Quantum — Now

**What it is:** This was the week's defining story, and it arrived in layers. First, the [NSA advised an immediate transition to post-quantum cryptography](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/) (2,777 points — one of the biggest HN threads of the year). Then [Anthropic and OpenAI issued a joint statement](https://www.anthropic.com/news/joint-statement-cryptography) (1,228 points) revealing that, while testing unreleased models, both labs separately found weaknesses in "some of the cryptography that protects the internet" — weaknesses in the underlying mathematics that "have always existed." Finally, a sharp technical essay asked the question everyone was thinking: [did AI rediscover a cryptographic attack the NSA has known about since 2015?](https://an.dywa.ng/ecc.html) (997 points). The answer it lays out is uncomfortable: the weakness centers on elliptic-curve cryptography, and specifically the 256-bit curves — **Curve25519 chief among them** — that have been the default in WireGuard, SSH, Signal, WhatsApp, Chrome, and Firefox for the better part of a decade.

**Why it matters:** For a self-hoster, this isn't abstract crypto news. It's the news that the exact primitives you've been using to secure your remote access may be quietly compromised by an attack your own threat model never accounted for. The joint statement is careful to note the findings don't affect NIST's post-quantum standards and aren't "an immediate threat to the public" — but the NSA's framing is urgent, and Filippo Valsorda's [measured read on the advisory](https://words.filippo.io/nsa-advisory/) is worth your time. The practical takeaway for the next few weeks: start taking stock of what asymmetric primitives your setup leans on, and lean on the migration paths that already exist. For SSH, that means considering post-quantum key exchange options; for TLS, checking whether your proxy and clients negotiate them. This is a "start the checklist" week, not a "panic and rip everything out" week.

**The takeaway:** The encryption you've relied on for a decade just got a shelf life. The migration starts now — and self-hosters, who control their own endpoints, are actually *better* positioned than most to move first.

[**NSA post-quantum advisory →**](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/) · [**Anthropic/OpenAI joint statement →**](https://www.anthropic.com/news/joint-statement-cryptography) · [**Did AI rediscover an NSA-held ECC attack? →**](https://an.dywa.ng/ecc.html)

---

## 2. WireGuard Charts a Path to v2 — and a Post-Quantum Upgrade

**What it is:** Right in the middle of the crypto news, [Jason Donenfeld posted to the WireGuard mailing list](https://lists.zx2c4.com/pipermail/wireguard/2026-December/009817.html) (1,005 points) with a rare, carefully-worded status update. The WireGuard project is aware of the cryptographic advances, he wrote, and is "actively charting a path forward." Two things stand out: first, he reminded everyone that WireGuard has *always* had a 256-bit pre-shared key option — if you can exchange a key out-of-band, your tunnel's security collapses down to breaking a 256-bit ChaCha20 key, which isn't happening, regardless of what happens to the asymmetric handshake. Second, he confirmed he's "begun investigating updating the protocol for a WireGuard v2," with an explicit note that this isn't an invitation to design-by-mailing-list.

**Why it matters:** WireGuard is *the* self-hosting VPN. It's what your tailscale, your site-to-site links, your phone-to-home tunnel all run on — and Curve25519 is the handshake at its heart. Donenfeld's post is exactly the steady, no-drama leadership the moment needed: here's what you can do *today* (pre-shared keys), here's what's coming *later* (v2 with versioned crypto), and no, we're not doing this by committee. For anyone running WireGuard at home, the actionable bit is concrete: if you have a way to securely pre-share a key, now is a good time to consider it. And if you don't, there are already post-quantum key-exchange schemes you can run *through* an existing tunnel and drop into the pre-shared-key slot. The upgrade path exists before v2 even ships.

**The takeaway:** WireGuard isn't panicking — and neither should you. But the project just gave you the clearest signal yet that a v2 is coming, and that the pre-shared-key option is the bridge across the gap.

[**Post Quantum WireGuard, WireGuard v2 →**](https://lists.zx2c4.com/pipermail/wireguard/2026-December/009817.html)

---

## 3. A Clean-Room Rust Driver for Nvidia GPUs Lands on Linux

**What it is:** [Nvdriver](https://github.com/QuixiAI/nvdriver) (954 points) is a clean-room, open-source Linux kernel driver for Nvidia GPUs, written in Rust, that appeared essentially out of nowhere and shot to the top of HN. It's early, it's rough, and it's not going to replace the proprietary driver tomorrow — but it's a real, working attempt to give Linux users a first-class Nvidia driver that isn't a closed blob.

**Why it matters:** The homelab crowd and the Nvidia crowd have been the *same* crowd ever since CUDA became the price of admission for local AI. Anyone who's done GPU passthrough in Proxmox, fought the proprietary driver through a kernel update, or watched an `nvidia-smi` call fail after a distro upgrade knows exactly why this matters: the closed driver is a recurring source of pain, and it's a black box you can't audit. A clean-room Rust driver — even a rough one — is the kind of project that, if it matures, could quietly transform the "just get the GPU working" experience for every self-hoster running local models or transcoding. It also pairs with the broader "Rust in the kernel" momentum that's been building all year. Don't put it in production this week, but absolutely star it, follow it, and watch where it goes.

**The takeaway:** The single most annoying piece of closed-source software in the homelab — the Nvidia driver — now has an open-source rival in its infancy. That's a long game worth rooting for.

[**Nvdriver on GitHub →**](https://github.com/QuixiAI/nvdriver)

---

## 4. The Open-Weights Flood Continues: Amazon Ergo and Qwen4-35B

**What it is:** Two more big open-weights releases this week. [Amazon Ergo](https://www.aboutamazon.com/amazon-ergo) (1,830 points) is a frontier, agentic reasoning model tuned for software engineering and agent workflows, released fully open-weights — with Amazon explicitly framing it as "put you in control of your AI, whether you want to run a model on your own hardware or customize it." And [Qwen4-35B-A3B](https://huggingface.co/Qwen/Qwen4-35B-A3B) (1,026 points) landed as a new mixture-of-experts model that's already racked up 100k+ downloads and thousands of likes in its first week.

**Why it matters:** We've been tracking local AI's ascent in this series for months — Inkling 2 Mini fitting reasoning on a laptop, the endless "how do I run an agent without their cloud" threads. This week confirmed the trend has gone mainstream. When *Amazon* ships an open-weights agentic model and explicitly markets it as "run it on your own hardware," the "local-first" argument stops being a niche homelab position and becomes a default. Qwen's 35B MoE is a reminder of the other half of the equation: the open models keep getting *smaller and cheaper* to run, not just bigger. For anyone building a self-hosted AI stack — a coding agent, a home assistant, an offline summarizer — the menu of models you can actually run on a single GPU got meaningfully better this week, from a vendor whose default posture is now "take the weights, it's yours."

**The takeaway:** The open-weights model market is now competitive enough that "run it at home" is a headline feature, not an afterthought. The gap between what the cloud offers and what you can self-host keeps narrowing.

[**Amazon Ergo →**](https://www.aboutamazon.com/amazon-ergo) · [**Qwen4-35B-A3B →**](https://huggingface.co/Qwen/Qwen4-35B-A3B)

---

## 5. Cloudflare Will Be Fully Post-Quantum in 2027 — and Your Reverse Proxy Should Keep Up

**What it is:** [Cloudflare announced Project Quantum Leap](https://blog.cloudflare.com/project-quantum-leap/) (926 points): it will be fully post-quantum across its network by 2027. Coming on the heels of the NSA advisory, it's the clearest signal yet that post-quantum is moving from "someday" to "a calendar date."

**Why it matters:** Self-hosters sit at the exact point where this shift bites first. You run your own reverse proxy — nginx, Caddy, Traefik, HAProxy — and it's terminating TLS right now. When the big CDNs, browsers, and clients start *preferring* post-quantum handshakes, the question isn't whether you should care; it's whether your proxy and your libraries will negotiate them without breaking. A proxy pinned to an old OpenSSL, or an internal service that balks at a PQ curve in the ClientHello, becomes a landmine the moment the ecosystem tips. The good news is that post-quantum TLS support has been filtering into the mainstream libraries for a while now; the bad news is that most homelabs are running whatever version shipped with the distro two years ago. This is a concrete, checkable action item: check your OpenSSL/TLS library version, check whether your proxy exposes PQ cipher suites, and put the upgrade on the roadmap *before* it's a compliance checkbox.

**The takeaway:** Post-quantum is no longer a distant apocalypse — it now has a year attached to it. The time to check your reverse proxy's TLS stack is now, not when a client refuses to connect.

[**Cloudflare Project Quantum Leap →**](https://blog.cloudflare.com/project-quantum-leap/)

---

## 6. "Wife and Kids Refuse to Use Tailscale and Authelia Just to Play Music" — the UX Wall

**What it is:** The [top r/selfhosted thread of the week](https://reddit.com/r/selfhosted/comments/1y7oz20/wife_and_kids_refuse_to_use_tailscale_and/) (554 points) is a confession that every self-hoster with a family has lived: you built the perfect privacy-preserving stack — Tailscale for access, Authelia for auth — and the people you built it *for* just want to tap a button and play music. They won't install the app, won't type the code, won't tolerate the friction.

**Why it matters:** This thread is the eternal tension at the heart of self-hosting, and it's why the community's answers matter more than any single tool. It's the same wall the week's crypto news sits behind: the gap between what's *technically right* (a WireGuard tunnel, a zero-trust auth layer) and what's *actually usable* by the humans in your house. The thread's replies are a masterclass in the real solutions people land on — Plex/Jellyfin's simpler auth paths, a single shared credential, a bookmark on the home screen, a reverse proxy that handles auth invisibly — and the honest truth that "just use Tailscale" is advice that works for *you*, not for a six-year-old who wants her playlist. It's a reminder that self-hosting is a usability problem as much as an infrastructure one, and that the best setup is the one your family will *actually use* rather than the one that wins on a security checklist.

**The takeaway:** The hardest bug in any homelab isn't the VPN or the auth proxy — it's getting the rest of the household to use the thing without friction. Design for the six-year-old, not the sysadmin.

[**Wife and kids refuse to use Tailscale and Authelia →**](https://reddit.com/r/selfhosted/comments/1y7oz20/wife_and_kids_refuse_to_use_tailscale_and/)

---

## 7. Google Play Integrity Locks Out Alternative Operating Systems

**What it is:** [A detailed writeup on Consumer Rights Wiki](https://consumerrights.wiki/w/Google_Play_Integrity_locks_out_alternative_operating_systems) (873 points) documents how Google's Play Integrity API is increasingly making apps refuse to run on de-Googled phones — with GrapheneOS, the privacy-hardened Android fork, as the most prominent casualty. Banking apps, payment apps, and a growing list of everyday services check Play Integrity on launch and silently degrade or refuse to start on a phone without Google's attestation.

**Why it matters:** This is the mobile mirror of the self-hosting ethos: if you can't trust your phone, you can't trust the rest of your stack. A self-hoster who runs a GrapheneOS device as their daily driver — or who's been considering de-Googling — is watching the rug get pulled on the apps they actually need, often the *financial* ones (the irony won't be lost on a banker). Play Integrity isn't really about security for the user; it's about Google asserting that only *its* attestation counts as "trusted," which pushes alternative OSes out of the "legitimate device" category one app at a time. It's a quiet, structural example of the same thing the crypto week dramatized: control over the hardware and software you depend on is increasingly something you have to *defend*, not something that's granted. The thread's broader point — that this will only accelerate — is a reason to keep the pressure on and to think hard about which apps you're willing to be locked out of.

**The takeaway:** De-Googling your phone is getting harder, not easier, and the lever is app compatibility rather than any technical barrier. Self-hosting your life means choosing your battles here too.

[**Google Play Integrity locks out alternative OSes →**](https://consumerrights.wiki/w/Google_Play_Integrity_locks_out_alternative_operating_systems)

---

## Honorable Mentions

- **Rex opens to everyone** (1,104 pts) — [Superlogical's "magical terminal"](https://www.superlogical.com/updates/rex-available-to-everyone) dropped its waitlist; a terminal-plus-multiplexer hybrid that a lot of homelabbers are eyeing as a tmux replacement.
- **568 tok/s on a single RTX 4090** — a [r/selfhosted post](https://reddit.com/r/selfhosted/comments/1y77wbi/568_toks_on_rtx_4090_for_copyheavy_coding_tasks/) squeezing NInfer + DFlash2 + n-gram caching for copy-heavy coding; the local-inference speed records keep falling.
- **Qwen3.8 27B at 264 tok/s with 176K context** — a [r/homelab post](https://reddit.com/r/homelab/comments/1y77yba/qwen38_27b_at_264_toks_with_176k_context_on_a/) doing the same for long-context work on one card.
- **"It started with Pi-hole…"** (1,384 pts) — the [top r/homelab post of the week](https://reddit.com/r/homelab/comments/1y7h8bz/it_started_with_pihole_then_down_the_rabbit_hole/) was the classic origin-story photo dump, and the comments are a warm reminder of why we all keep adding one more service.
- **HomeXDR** — a [self-hosted EDR/XDR with a built-in SIEM](https://reddit.com/r/homelab/comments/1y7cibb/homexdr_a_selfhosted_edrxdr_with_a_builtin_siem/) aimed at homelabs; ambitious, early, and a sign that even the security-monitoring layer is being self-hosted now.

---

## Closing Thought

Last week I wrote that the fine print is coming for you — from regulators, from vendors, from supply chains. This week the message got even more foundational: **the math you've been trusting is getting a deadline.**

Think about what actually happened over seven days. The NSA — the *NSA* — put out an advisory telling the world to move to post-quantum crypto immediately. Two of the biggest AI labs confirmed they'd found weaknesses in the cryptography underneath the internet, weaknesses that predate all of it. The specific curve that got implicated is the one sitting inside WireGuard and SSH, the two tools that *are* self-hosting's remote access. And then, with remarkable calm, the person who wrote WireGuard said: here's the bridge (pre-shared keys), here's the plan (v2), and no, we're not redesigning it on a mailing list. That, right there, is the whole self-hosting philosophy in miniature — take the scary headline, find the boring, workable next step, and ship it.

The week wasn't all crisis, either. An open Rust driver for Nvidia GPUs appeared. Amazon handed out open-weights models and said "run it on your own hardware." Local inference hit 568 tokens a second on one card. The movement keeps *shipping* — even as the ground underneath it shifts. And maybe that's the real lesson of the crypto wake-up call: self-hosting has always been about not outsourcing the parts that matter. This week reminded us that the parts that matter now include the *math* — and that the people who own their own endpoints are the ones who get to move first, not last.

What did the crypto news change for *your* setup? Did you add a pre-shared key, check your SSH, or just stare at your WireGuard config for a while? Drop a comment — I read every one.

---

_This is a weekly series covering trending self-hosted projects, homelab tools, and open-source infrastructure. Subscribe via RSS or follow devhandbook.io for more._
