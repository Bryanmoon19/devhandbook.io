---
layout: post.njk
title: "Post-Quantum for Your Homelab: Harden SSH, WireGuard & TLS Against Harvest-Now-Decrypt-Later"
date: 2026-12-03
description: "Your homelab's SSH, WireGuard and TLS traffic is a harvest-now-decrypt-later target. Here's the practical migration: enable hybrid post-quantum key exchange in OpenSSH, add Rosenpass to WireGuard, and know what actually changes on a Proxmox box — without waiting for your distro."
tags: ["post-quantum", "pqc", "ssh", "wireguard", "tls", "cryptography", "security", "homelab", "self-hosting", "sovereignty", "openssh", "rosenpass", "mlkem", "sntrup761"]
author: "Bryan Moon"
canonical: "https://devhandbook.io/blog/2026-12-03-post-quantum-self-hosted-ssh-wireguard-tls/"
---

> **Update (Dec 5, 2026):** The NSA has since issued an unprecedented *"immediate transition"* advisory that quietly implicates P-256, Ed25519 and 256-bit ECC specifically. Read the follow-up — [the ordered key-rotation checklist](/blog/2026-12-05-nsa-immediate-pqc-advisory-key-rotation-checklist/) — for what actually changed and what to rotate first.

Here's an uncomfortable thought experiment.

Right now, someone can record every byte of encrypted traffic flowing into and out of your homelab — your SSH sessions, your WireGuard tunnel, your TLS handshakes to internal services — and store it. They can't read it today. But the moment a sufficiently powerful quantum computer exists, a class of math your entire trust stack rests on (RSA, ECDH, ECDSA) falls apart, and every one of those stored packets decrypts retroactively.

This has a name: **"harvest now, decrypt later" (HNDL).** It's not a fringe theory — it's the explicit reason the NSA published [CNSA 2.0](https://www.nsa.gov/Press-Room/News-Highlights/Article/Article/4215482/nsa-releases-guidance-on-migrating-to-post-quantum-cryptography/) guidance telling organizations to begin migrating to post-quantum cryptography *now*, with hard timelines through the early 2030s.

The framing most self-hosters miss: **"post-quantum" is not a future problem.** If any of your traffic is worth storing, the attack already started. The question isn't whether to migrate — it's whether your current sessions will be retroactively exposed. And here's the good news: for the three things a homelab actually relies on — SSH, WireGuard, and TLS — the fixes are shipping *right now* in tools you already run.

This guide is the practical migration playbook, not another crypto explainer. By the end you'll have hybrid post-quantum key exchange enabled on SSH and WireGuard, and know exactly what's safe to defer.

## The One Concept That Matters: "Hybrid"

Post-quantum algorithms are new. New enough that cryptographers aren't willing to bet a connection on them *alone* — a subtle flaw could be found tomorrow. So the pragmatic answer deployed everywhere is **hybrid key exchange**: do both a classic exchange (X25519/ECDH, which we trust today) *and* a post-quantum exchange, then combine the two shared secrets. If the PQ part is ever broken, the classic part still protects you; if quantum computers arrive, the PQ part protects you.

You'll see this pattern in every recommendation below. It's the reason "enable post-quantum" is usually a one-line config change, not a rip-and-replace — the hybrid *is* the deployment strategy.

## 1. OpenSSH: You Might Already Be Post-Quantum

This is the best-kept secret in the migration. **OpenSSH has shipped a hybrid post-quantum key exchange by default since version 9.0 (April 2022).**

The algorithm is `sntrup761x25519-sha512@openssh.com` — Streamlined NTRU Prime (post-quantum) hybridized with X25519 (classic). From the [official 9.0 release notes](https://www.openssh.com/txt/release-9.0):

> *"use the hybrid Streamlined NTRU Prime + x25519 key exchange method by default... The NTRU algorithm is believed to resist attacks enabled by future quantum computers and is paired with the X25519 ECDH key exchange... to prevent 'capture now, decrypt later' attacks."*

So if your server and client are both on OpenSSH 9.0+, your SSH sessions have *already* been protected against HNDL for years. Since OpenSSH 9.9, a second hybrid — `mlkem768x25519-sha256` (ML-KEM-768, the NIST-standardized lattice scheme, + X25519) — is also available by default. And OpenSSH 10.0 went further, removing the legacy finite-field Diffie-Hellman group exchanges (`diffie-hellman-group-exchange-*`) from the default list entirely.

### Check what you actually have

On any machine, list the key-exchange algorithms your SSH build supports:

```bash
ssh -Q kex
```

On a current system you should see both hybrids in the list:

```
sntrup761x25519-sha512
sntrup761x25519-sha512@openssh.com
mlkem768x25519-sha256
```

If those lines are present, you're post-quantum-capable. To *confirm* the handshake actually negotiated a PQ algorithm, connect with verbose logging and look at the `kex` line:

```bash
ssh -v user@host 2>&1 | grep -i kex
# look for: kex: algorithm: sntrup761x25519-sha512@openssh.com
```

### What to do if they're missing

The fix is usually "update OpenSSH," not a config dance. If you're on an old distro (or a stripped-down container) and the hybrid KEXes are absent, add them to the client and server configs explicitly:

```
# /etc/ssh/ssh_config  (client)  and  /etc/ssh/sshd_config  (server)
KexAlgorithms sntrup761x25519-sha512@openssh.com,mlkem768x25519-sha256,curve25519-sha256
HostKeyAlgorithms ssh-ed25519,sk-ssh-ed25519@openssh.com
```

Two cautions, both real and both worth respecting:

1. **Don't hardcode PQ-only.** Always keep `curve25519-sha256` (classic) in the list. If you list only the hybrids and a client doesn't support them, the connection fails. Hybrid means *both*, not *instead of*.
2. **Ed25519 keys are fine for authentication** (and stay the recommendation — `ssh-ed25519`). The harvest-now-decrypt-later risk lives in the *key exchange* (the ephemeral session secret), not your long-term auth keys in the same way — but note that RSA *host keys* and RSA *user keys* are the thing to migrate away from eventually. If you still have `ssh-rsa` keys in your `~/.ssh/authorized_keys`, now's a good time to replace them with Ed25519, which you should be doing anyway.

## 2. WireGuard: Post-Quantum Arrives Via Rosenpass

WireGuard is a homelab staple — it's the tunnel into your network when you're away from home. Its base protocol uses Curve25519 (classic ECDH), which is *not* post-quantum. But WireGuard's design is deliberately crypto-agile, which is why the community's post-quantum answer slots in cleanly.

**[Rosenpass](https://rosenpass.eu/)** is the post-quantum layer for WireGuard. It's a small daemon that sits alongside WireGuard and performs an *additional* post-quantum handshake — using **Classic McEliece** (a code-based scheme, the oldest and best-studied PQ family) hybridized with **Kyber**. The two handshakes' secrets are combined into a fresh symmetric key, so you get post-quantum security *and* WireGuard's existing speed and simplicity. If Rosenpass's PQ component were ever broken, WireGuard's native Curve25519 still protects the tunnel.

The key architectural point: **Rosenpass doesn't replace WireGuard — it wraps it.** Both peers run `rosenpass` alongside their `wg-quick` instance; Rosenpass exchanges a PQ key and hands WireGuard the derived PSK. It's an additive layer, which means you can adopt it incrementally on the tunnels that matter without disrupting the rest of the network.

Here's the shape of it (conceptually — your exact paths vary by distro):

```bash
# 1. Generate a Rosenpass keypair (one per peer)
rosenpass generate-keys --sk-file rp-sk --pk-file rp-pk

# 2. Run Rosenpass alongside wg-quick, pointed at the WireGuard interface
#    (rosenpass exchanges the PQ key and applies it as the tunnel's PSK)
rosenpass exchange-config \
  --private-key rp-sk \
  --listen 0.0.0.0:9999 \
  --peer <peer-rp-pk> \
  --wireguard wg0
```

The exact CLI has evolved across Rosenpass releases, so **treat the above as the shape, not the literal command** — check the current [Rosenpass README](https://github.com/rosenpass/rosenpass) for your version. The durable takeaway is the *model*: a sidecar daemon adds PQ to your existing WireGuard config without a rip-and-replace.

### The honest state of the world

Two things worth saying plainly so you don't get misled:

- **Rosenpass is the real, established path** for post-quantum WireGuard today — it's the project with actual published research behind it (the paper is linked from the site). But it's still a sidecar you add yourself, not something your distro's `wg-quick` does out of the box yet.
- **"WireGuard v2" and native post-quantum support are in-progress**, not shipped. You'll see headlines about post-quantum WireGuard; treat them as direction-of-travel, not something to `apt install` today. When native PQ lands in mainline WireGuard, it'll likely use ML-KEM — but until then, Rosenpass is the practical answer.

## 3. TLS: The Longest Pole, and the One to Sequence Carefully

TLS is where the homelab migration gets genuinely hard — and where most people over-rotate. Your internal services talk TLS (via step-ca internal certs, reverse proxies, HTTPS to web UIs), and those certs are the RSA/ECDSA signatures that become forgeable under quantum attack.

The honest picture:

- **NIST finalized the post-quantum standards in 2024**: ML-KEM (key exchange), ML-DSA (signatures), and SLH-DSA (stateless hash-based signatures). They're real and standardized.
- **Hybrid TLS is coming but not universal.** Browsers and major stacks are rolling out hybrid ML-KEM key agreement (TLS 1.3 already supports the plumbing), but widespread *hybrid certificate* issuance — signed with a PQ algorithm — is still maturing. `step-ca` and Let's Encrypt-style internal issuance will adopt this, but it's the slowest-moving layer of the three.

**The right sequencing for a homelab:**

1. **Do SSH and WireGuard first** (sections 1–2) — those are one-line or sidecar changes with immediate, real protection, and they're the tunnels an attacker is most likely to harvest.
2. **For TLS, start with the parts you control now:**
   - Ensure your internal services use **TLS 1.3** and modern cipher suites (drop TLS 1.0/1.1 entirely — they're dead weight).
   - Prefer **Ed25519** for any keys/certs you generate yourself (step-ca supports it) — it's not post-quantum, but it removes RSA from places you'd otherwise have to migrate later.
   - **Watch your cert authority's PQ roadmap.** When step-ca / Let's Encrypt ship hybrid PQ issuance, adopt it on your internal PKI. That's a re-issue, not a re-architecture — you already built the ACME automation.
3. **Don't panic-buy anything.** There is no emergency "replace all my certs tonight" task. TLS migration is a multi-year industry transition; your job is to be *ready* and *non-blocking*, not done overnight.

## What Actually Changes on a Proxmox Homelab

To ground this in the concrete: if you run Proxmox (or any Debian/Ubuntu home server) with SSH access, WireGuard remote access, and step-ca internal certs, here's the whole migration in checklist form:

- [ ] `ssh -Q kex` on server and client shows `sntrup761x25519-sha512` / `mlkem768x25519-sha256` (if not: update OpenSSH).
- [ ] Confirm one real connection negotiates a hybrid KEX (`ssh -v ... | grep kex`).
- [ ] Replace any `ssh-rsa` keys in `authorized_keys` and `known_hosts` with Ed25519.
- [ ] Audit `sshd_config` for hardcoded `KexAlgorithms` that might be *pinning old* algorithms (a surprising number of "hardening" guides do this — pinning is now counterproductive).
- [ ] For your WireGuard remote-access tunnel: evaluate Rosenpass on the peer that matters most.
- [ ] Internal TLS: enforce TLS 1.3, prefer Ed25519 in step-ca issuance, and note your CA's PQ timeline for later.
- [ ] Set a calendar reminder to re-check WireGuard's native PQ status in 6–12 months — this is the one that will "just get faster and simpler" over time.

## The Bottom Line

The post-quantum migration for a homelab is **not a big scary project — it's three small ones, and you've probably already done the first by accident.**

- **SSH:** likely already post-quantum if you're on OpenSSH 9.0+. Verify with `ssh -Q kex` and move on.
- **WireGuard:** add Rosenpass as a sidecar for the tunnels that matter.
- **TLS:** sequence it — enforce TLS 1.3 and Ed25519 now, adopt hybrid PQ certs when your CA ships them.

The trap isn't that the work is hard. It's that it's *deferrable* — and "harvest now, decrypt later" means every day you defer is another day of traffic someone might be storing. The hybrid designs already in your toolchain exist precisely so that you don't have to choose between "wait for the standards to settle" and "protect yourself now." You get both. Go flip the switches.

---

*Sources: [OpenSSH 9.0 release notes](https://www.openssh.com/txt/release-9.0) (sntrup761x25519 default), [OpenSSH 9.9 release notes](https://www.openssh.com/txt/release-9.9) (ML-KEM hybrid), [Rosenpass project](https://rosenpass.eu/) (post-quantum WireGuard), [NSA CNSA 2.0 guidance](https://www.nsa.gov/Press-Room/News-Highlights/Article/Article/4215482/nsa-releases-guidance-on-migrating-to-post-quantum-cryptography/) (migration timelines). Algorithm behavior verified against a live OpenSSH 10.3 build (`ssh -Q kex`).*
