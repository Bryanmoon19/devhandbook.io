---
layout: post.njk
title: "The NSA's 'Immediate PQC Transition' Advisory: What Actually Changed, and Your Ordered Key-Rotation Checklist"
date: 2026-12-05
description: "The NSA just told everyone to move to post-quantum cryptography immediately — and, read carefully, its language quietly implicates P-256, Ed25519 and 256-bit elliptic curves. Here's what's actually known vs. overblown, and the exact order to rotate your SSH, GPG, TLS and CI keys this weekend."
tags: ["post-quantum", "pqc", "p-256", "ed25519", "x25519", "cryptography", "security", "ssh", "gpg", "tls", "nsa", "nist", "ml-kem", "homelab", "self-hosting"]
author: "Bryan Moon"
canonical: "https://devhandbook.io/blog/2026-12-05-nsa-immediate-pqc-advisory-key-rotation-checklist/"
affiliate: false
cta: true
---

Two days ago I published a guide on hardening your homelab's SSH, WireGuard and TLS against harvest-now-decrypt-later. It was framed as a "someday" problem — something to sequence over months.

Then the NSA published something it has *never* published before, and the timeline collapsed to "immediately."

Here's the thing I want to be careful about, because the internet is currently doing the opposite. If you opened Hacker News this week you saw a thread titled *"I just heard from a reliable source that ECC P-256 was broken."* That's a **rumor** — a credible-sounding one with real evidence behind it, but still a rumor. Nobody with actual knowledge has confirmed a break in the way a layperson means "broken." What actually happened is more interesting, more subtle, and — for what you should *do* — not that different.

This post is the honest version: what the NSA actually said, what it implies when you read it like a cryptographer, what we still *don't* know, and the exact ordered checklist to rotate your keys this weekend regardless of how the rumor resolves.

## What the NSA Actually Said

On December 2, 2026, the NSA published an advisory with a title that broke its own pattern: **"NSA Advises Immediate Transition to Post-Quantum Cryptography to Protect National Security Systems."**

The key paragraph:

> "Frontier [superintelligence] companies have engaged with the U.S. government to responsibly disclose recent discoveries that impact the security of some cryptographic systems currently in use. This threat, alongside the existing concerns about quantum computing, presents a significant threat to cryptographic systems protecting sensitive information."

Two things matter here. First, **"some cryptographic systems currently in use"** — not "future systems," not "quantum computers someday." *Currently in use.* Second, "alongside the existing concerns about quantum computing" tells you this is **not** (only) about a quantum computer. It's a *separate* discovery, disclosed by AI/tech companies, that weakens cryptography *today*.

The NSA's separate prioritization guidance is where the real signal is. It tells system owners to:

> "Record which algorithms each system uses for key establishment, signatures, and certificates, particularly checking for algorithms **not** approved in CNSA 2.0 or CNSA 1.0 (e.g., DSA, **elliptic curves other than P-384 or P-521** for ECDH or ECDSA, **EdDSA**, deprecated Diffie-Hellman groups, **pairing-based cryptography**)."

## The Read-Between-the-Lines Part

Bruce Schneier read that list and did what cryptographers do — looked at what's *excluded*:

- **"Elliptic curves other than P-384 or P-521"** — that's a polite way of naming **P-256** without naming it. P-256 is, by an enormous margin, the most widely deployed elliptic curve on the planet. It's in your TLS certs, your SSH keys, your WebAuthn, your JWT signing keys.
- **"EdDSA"** — in the NIST specifications, the only EdDSA curve is **Ed25519**. This implicates **X25519 / Curve25519 / Ed25519** — the modern, "good" curve everyone migrated *to* over the last decade to get *away* from RSA and the NIST P-curves.
- **"Pairing-based cryptography"** — preponderantly done over curves with ~256-bit prime subgroup order (BLS12-381's *name* says 381, but its group order is 255 bits). Another hint that it's specifically **256-bit ECC** that's in trouble.

Notice what is **conspicuously absent**: **RSA is not called out.** If this were a blanket "move everything to post-quantum" push, RSA — the oldest, slowest, most-deployed algorithm — would be first on the list. It's not. The list is *specific* to 256-bit elliptic curves and their derivatives.

And here's the single most telling detail, per Schneier: the NSA is now recommending **X25519MLKEM768** — the hybrid key exchange from [RFC 10024](https://www.rfc-editor.org/rfc/rfc10024.txt) — *"against all its previous recommendations."* The NSA had historically been the conservative one, slow to bless hybrids and slow to bless anything it hadn't fully vetted. For it to say "use this hybrid *right now*" is the cryptographic equivalent of the fire alarm.

## What We Do NOT Know (and I Won't Pretend Otherwise)

This is where I part ways with the rumor mill, and I'd ask you to do the same:

1. **There is no confirmed break of P-256 in the "your TLS is readable" sense.** The responsible-disclosure framing means: the relevant parties know *something*, and they've agreed not to say what yet. Schneier's read — which is the best-informed public read I can find — is that this is *"almost certainly not a break that exposes operational systems, but one that significantly weakens the current parameters."*
2. **Cryptographers and normal people mean different things by "broken."** To a cryptographer, "broken" can mean "an attack exists that's faster than brute force but still wildly impractical." To you, "broken" means "someone can read my data." Those are different universes. Most likely this is the former, *heading toward* the latter if not addressed.
3. **CISA and industry explicitly dialed back the panic.** CISA's statement: *"recent [SI] advances do not present an immediate and widespread threat to that cryptography."* And eight companies — Amazon, Anthropic, Apple, Cloudflare, Google, Microsoft, OpenAI, and Oracle — issued a joint statement supporting the *transition* while conspicuously *not* declaring an emergency.

So the honest posture is: **something real happened, it's specific to 256-bit ECC, and the responsible move is to start migrating — but there is no evidence your data is currently exposed.** This is a "rotate your keys in an orderly way over the next weeks/months" situation, not a "burn everything tonight" situation.

## Why This Matters More Than the Quantum Scare

Here's the genuinely new part, and why this is different from every post-quantum article written before this week.

The classic post-quantum story was: *"A quantum computer will eventually break RSA and ECC, so migrate to ML-KEM and ML-DSA before one exists."* That's a future threat with a multi-year runway, and you could reasonably defer it.

This is different. This is **a present-day, non-quantum disclosure about the curves you're using right now.** It's not "someday a quantum computer." It's "the math that's securing you today has been quietly found weaker than we thought, by people using AI to do cryptanalysis, and the government is telling you to move."

Which means the advice is no longer "wait for standards to settle." It's: **prefer the algorithms the NSA just blessed (P-384/P-521, ML-KEM, ML-DSA), and stop generating new P-256/Ed25519 keys for anything that needs to last.**

That's a real, actionable change you can make *today*, without waiting for anything.

## The Ordered Key-Rotation Checklist

Here's the part you can actually use. This is the order I'd rotate things, from "most likely to be harvested / easiest to rotate" to "hardest." You don't have to do it all tonight — but start at the top.

### 1. SSH keys (easiest, do it first)

Your SSH keys are the highest-value, easiest-to-rotate target. If you generated them years ago, they're probably `ed25519` or `ecdsa` (P-256) — both now implicated.

```bash
# Generate a new key. If you must use ECC, prefer P-384 (secp384r1).
# For the future-proof choice, this is where ML-DSA lands once ssh-keygen ships it.
ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519_2026 -C "your@email"

# BUT — note the subtlety below. The curve question is live, so also consider:
ssh-keygen -t ecdsa -b 384 -f ~/.ssh/id_ecdsa_p384 -C "your@email"
```

The honest caveat, because this is changing under us: **Ed25519 is implicated by this advisory, and there's no clean drop-in replacement that's *both* widely supported and post-quantum yet.** The near-term play is: (a) rotate *to* fresh keys so nothing old and long-lived is sitting around, and (b) prefer P-384 if you're generating ECC, and (c) watch for `ssh-keygen` ML-DSA support in the next OpenSSH releases. For now, rotating to a *fresh* Ed25519 key is still better than an old one — a key that's existed for 3 years has had 3 years to be harvested.

Then deploy the new key and retire the old:

```bash
ssh-copy-id -i ~/.ssh/id_ed25519_2026 user@host   # add new key
# then in ~/.ssh/authorized_keys on the host, delete the old key line
```

### 2. Git signing keys (GPG / SSH)

If you sign commits with a GPG key or an SSH key, that key's fingerprint is on every commit you've ever made, and it proves "you" said something. Rotating it is cheap:

```bash
# List your current signing key
gpg --list-secret-keys --keyid-format LONG

# Or, if you sign with SSH (modern GitHub/GitLab):
git config --global user.signingkey ~/.ssh/id_ed25519_2026.pub
```

Re-sign or at minimum re-register the new key with GitHub/GitLab so new commits use it. Old commits keep their old signatures — that's fine, you can't rewrite history, and the old key's job was "attest to things as of the time they were made," which still holds for now.

### 3. TLS certificates (your internal PKI + any long-lived certs)

If you run your own CA (step-ca, or the Let's Encrypt-style internal issuance from my earlier post), the migration is: **stop issuing new P-256 certs, prefer P-384, and track your CA's ML-DSA/ML-KEM roadmap.**

The practical near-term move for a homelab:

```bash
# If you're using step-ca, check what curve your new certs use
# Prefer P-384 for ECDSA certs until ML-DSA issuance lands
step ca certificate --kty EC --curve P-384 hostname.internal hostname.crt hostname.key
```

For public-facing certs (Let's Encrypt), there's nothing for *you* to do yet — this is a CA-side transition. What you *can* do is make sure your *clients* support hybrid PQ key exchange (TLS 1.3 + X25519MLKEM768, per RFC 10024), which protects the *handshake* even before certs migrate. Most current browsers and `curl`/OpenSSL builds already negotiate this where the server supports it.

### 4. CI/CD secrets and signing (slowest, most sensitive)

Your CI pipelines are full of long-lived secrets — deploy keys, npm/PyPI/GitHub tokens, signing keys for releases. These are the hardest to rotate *and* the ones a sophisticated attacker most wants (they gate the software supply chain).

The checklist:

- [ ] Audit which CI secrets are P-256/Ed25519-backed (deploy keys, GPG signing keys for releases).
- [ ] Rotate deploy keys to fresh Ed25519 (or P-384) — this is mechanical, `gh repo` and your CI provider make it a few clicks.
- [ ] Check whether your package registry supports any PQ signing (most don't yet) — until they do, the move is *shorter key lifetimes*, not a different algorithm.
- [ ] Turn on branch protection / signed-commits enforcement so a harvested key can't silently sign a malicious commit.

### 5. Everything else (WebAuthn, JWTs, hardware keys)

- **WebAuthn / FIDO2 security keys**: mostly built on P-256. There's no user-actionable fix yet — this is a standards-body and hardware-vendor migration. Note it, don't lose sleep over it.
- **JWTs and app signing**: if you run services that sign JWTs with ES256 (P-256), the move is ES384 (P-384) for new deployments, and watch for ML-DSA JWS support. ES256 is *everywhere*, so this is a slow industry turn, but you can stop *creating* new ES256 in your own code.

## What Actually Changes vs. My Two-Days-Ago Post

Two days ago I told you the homelab migration is "three small tasks, and you've probably already done the first by accident." That framing was right *at the time*. This advisory sharpens one specific edge of it:

- **SSH**: previously "likely already post-quantum if you're on OpenSSH 9.0+." Still true for the *quantum* threat (hybrid KEX is live). But the *new* signal is about the *key type* — if your `id_ed25519` has existed for years, rotate it. Different layer, same "do it" conclusion.
- **WireGuard**: Rosenpass is still the post-quantum answer. Unchanged.
- **TLS**: previously "sequence it, adopt hybrid PQ certs when your CA ships." Now: **enforce TLS 1.3 + X25519MLKEM768 *now*** (that's the NSA-endorsed hybrid, and it's already in the wild), and prefer P-384 over P-256 for anything you issue yourself.

The through-line: **nothing I wrote two days ago is wrong, but the urgency on the *key type* question just went from "someday" to "start this weekend."**

## The Bottom Line

Don't panic. But don't do nothing.

The honest summary of a genuinely confusing week:

1. **The NSA issued an unprecedented "immediate transition" advisory** — the first time it's ever told people to move *now*, not "plan for the future."
2. **Read carefully, it implicates P-256, Ed25519, and 256-bit ECC specifically** — by exclusion, not by a direct statement. RSA is conspicuously *not* named.
3. **There is no confirmed, operational break.** CISA and eight major tech companies explicitly said "no immediate widespread threat." The "P-256 is broken" thread is a rumor, not a finding.
4. **The responsible move is ordered rotation, starting now:** SSH keys → signing keys → TLS → CI secrets. Prefer P-384 over P-256 for new ECC, enforce X25519MLKEM768 for TLS handshakes, and stop generating new P-256/Ed25519 for anything that needs to live a long time.

The people who get burned by this kind of thing aren't the ones who panic or the ones who ignore it. They're the ones who wait to see how the rumor resolves before doing anything. You now know enough to start rotating — which is the only part of this that's fully in your control.

---

*Sources: [NSA "Immediate Transition to Post-Quantum Cryptography" advisory](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/) (Dec 2, 2026), [Bruce Schneier's analysis](https://www.schneier.com/blog/archives/2026/12/nsa-urging-transition-to-post-quantum-cryptography.html) (Dec 4, 2026), [RFC 10024 — Post-Quantum Traditional Hybrid Key Agreement for TLS 1.3](https://www.rfc-editor.org/rfc/rfc10024.txt) (X25519MLKEM768, Aug 2026), [CISA statement](https://www.cisa.gov/) on recent SI advances, and the [joint industry statement](https://www.anthropic.com/) from Amazon/Anthropic/Apple/Cloudflare/Google/Microsoft/OpenAI/Oracle. The "P-256 broken" claim is reported here as a **rumor** with evidence, not a confirmed finding — the advisory's implications are read from the NSA's own prioritization guidance.*
