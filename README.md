# Compression Leak

**Status:** working interactive teaching implementation with automated checks. Passing CI or successful publication is not a formal security audit. GitHub Pages publication includes an explicit source-SHA check against served bytes.

## What It Is

A browser-only length-oracle experiment: build a synthetic response containing a fictional private token and an attacker-controlled reflected guess. Run native gzip, then real WebCrypto AES-256-GCM, and measure the *encrypted* byte length. All contents and keys stay local. No network attack is performed.

## Exhibits

1. **Shared dictionary:** compress secret and reflection together, encrypt, authenticate, and compare four equal-length guesses to observe match-dependent size.
2. **Independent dictionaries:** compress the two inputs separately so their gzip members share no compression history. Separately compressed records can still have different lengths even when their uncompressed byte counts match.
3. **No compression:** compare equivalent input lengths and see why this removes this particular compression signal, but not ciphertext-length leakage in general.
4. **One measurement:** demonstrate that a single sample does not prove secrecy or let an observer confidently identify a token.
5. **Fail closed:** malformed guesses and unsupported compression modes produce errors, not deceptively successful results.

## When to Use It

Correct encryption and authentication do not conceal message length. Compressing an attacker-controlled guess beside a secret may leak information, as in BREACH and related compression-oracle attacks.

**Do not use:** This code with real keys, credentials, signatures, records or adversaries. The experiment isolates one mechanism; it is not a deployable cryptographic service.

## Live Demo

[Open Compression Leak](https://systemslibrarian.github.io/crypto-lab-compression-leak/). Publication is performed through GitHub Actions. The deploy job checks that the page serves the exact source commit before reporting a successful deployment. If this check fails, the public site must be treated as **unverified** even if an earlier artifact was published.

## What Can Go Wrong

The experiment models the data-dependent size signal, not a production BREACH exploit. A tie among compressed sizes is inconclusive, and even perfect size equality across four probes is not a general length-hiding security proof.

## Real-World Usage

[BREACH](https://breachattack.com/); NIST SP 800-38D (AES-GCM); gzip/DEFLATE (RFC 1952/1951). Related: [AES Modes](https://systemslibrarian.github.io/crypto-lab-aes-modes/), [Protocol Composition](https://systemslibrarian.github.io/crypto-lab-protocol-compose/), [Order Leak](https://systemslibrarian.github.io/crypto-lab-order-leak/).

## How to Run Locally

Install with `npm ci`, run `npm test`, `npm run build`, and `npm run test:a11y` before using `npm run dev`. Browser tests serve a freshly rebuilt production artifact. Do not skip the accessibility or correctness gate.

## Related Demos

[BREACH](https://breachattack.com/); NIST SP 800-38D (AES-GCM); gzip/DEFLATE (RFC 1952/1951). Related: [AES Modes](https://systemslibrarian.github.io/crypto-lab-aes-modes/), [Protocol Composition](https://systemslibrarian.github.io/crypto-lab-protocol-compose/), [Order Leak](https://systemslibrarian.github.io/crypto-lab-order-leak/).

## Build & Verify

The suite checks real gzip bytes, two official NIST AES-256-GCM known-answer cases for SP 800-38D -- Example #1's tag over an empty plaintext, and Example #2's ciphertext and tag asserted separately over 64 bytes, ciphertext size including the 16-byte tag, genuine decrypt-and-authenticate, secret-dependent size measurements, defenses in this fixture, malformed guesses and unsupported modes. Browser tests exercise the rendered leak and mitigations.

CI runs Vitest and Playwright, checks the production build, and refuses deployment on failures. After the Pages publish step, a fresh HTTP GET must return `deployment.json` identifying the exact `GITHUB_SHA` and GitHub repository, and a second GET must return HTML containing the app mount. The hosted source SHA is **deployed build identity evidence**, not a cryptographic security proof. Full negative-claim and mutation-test compliance remains subject to independent review.

## Research update — 15 November 2026

[Criminology: Refined Techniques for Compression Side-Channel Attacks](https://eprint.iacr.org/2026/1972) (Song, Mareková and Paterson, IACR ePrint 2026/1972, full version of a paper to appear at ACM CCS 2026) presents telescoping, chaining and collision-based amplification techniques that make DEFLATE compressed-length differences grow roughly linearly with query length, composes them into "CRIME automata" — crafted query strings that steer the compressor's internal state — and reports recovering a 32-byte alphanumeric secret cookie with 214.9 queries on average under uniform-length noise of up to 100 B, which the authors present as overcoming existing noise-based countermeasures such as random padding. This lab demonstrates none of the noise or padding mitigations that amplification targets, and its two comparisons sit on either side of the paper's §2.3: disabling compression is that section's default, its review of mitigations being framed for the case where "disabling compression altogether proves to be too costly"; separate gzip contexts for the secret and the reflected guess match the "separating secrets" option that review says can mitigate or potentially eliminate the side channel, with the caveats there that identifying and separating secrets is error-prone in real systems and that separately compressed secrets can still leak when different users' secrets share one plaintext. The page implements none of the paper's amplification or automata; a single sample or tied lengths remain inconclusive here, and this fixture is no evidence about how the paper's techniques perform against any real system.

---

*One of the browser demos in the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*

## Further reading

<!-- BEGIN GENERATED FURTHER READING -->

- **AES component.** National Institute of Standards and Technology (US). Advanced Encryption Standard (AES). FIPS 197, updated 2023. [doi:10.6028/NIST.FIPS.197-upd1](https://doi.org/10.6028/NIST.FIPS.197-upd1). The defining AES construction specification for the component named in the lab.
- **GZIP format reference.** P. Deutsch. GZIP file format specification version 4.3. RFC 1952, 1996. [doi:10.17487/RFC1952](https://doi.org/10.17487/RFC1952). The lossless compression file-format specification; an Informational RFC.

<!-- END GENERATED FURTHER READING -->

The page and this list share `src/reading.json`. Run `npm run reading:write` in the application directory after editing it; the build runs `npm run reading:check`. [The verification record](docs/doi-verification.json) records bibliographic metadata and editions. Existing cryptographic code and dated research claims are unchanged.
