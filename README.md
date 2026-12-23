# Compression Leak

**Status:** working interactive teaching implementation with automated checks. Passing CI or successful publication is not a formal security audit. GitHub Pages publication includes an explicit source-SHA check against served bytes.

## What It Is

A browser-only length-oracle experiment: build a synthetic response containing a fictional private token and an attacker-controlled reflected guess. Run native gzip, then real WebCrypto AES-256-GCM, and measure the *encrypted* byte length. All contents and keys stay local. No network attack is performed.

In the Challenge, students write this attack themselves in Python: in every game they find a secret token, picked at random, from nothing but encrypted lengths, and they measure how often their program is right.

## Exhibits

1. **Shared dictionary:** compress secret and reflection together, encrypt, authenticate, and compare four equal-length guesses to observe match-dependent size.
2. **Independent dictionaries:** compress the two inputs separately so their gzip members share no compression history. Separately compressed records can still have different lengths even when their uncompressed byte counts match.
3. **No compression:** compare equivalent input lengths and see why this removes this particular compression signal, but not ciphertext-length leakage in general.
4. **One measurement:** demonstrate that a single sample does not prove secrecy or let an observer confidently identify a token.
5. **Fail closed:** malformed guesses and unsupported compression modes produce errors, not deceptively successful results.
6. **Challenge:** write a Python program that recovers the token from the lengths, first among four candidates and then word by word. See [below](#challenge-recover-a-token-from-encrypted-lengths-in-python).

## Challenge: Recover a Token from Encrypted Lengths in Python

The [Challenge panel](https://systemslibrarian.github.io/crypto-lab-compression-leak/#challenge) lets
students write and run Python in the page. It has two exercises, both at intermediate level.

| Exercise | The secret token | Measurements | A guess without measuring is right in |
| --- | --- | --- | --- |
| Four candidates | one of the four candidates of the workbench, such as `DUSK-FOX-7` | 4 | 1 game out of 4 |
| Word by word | `WORD-WORD-WORD-WORD-7`, four different words from a public list of 16 | 100 | 1 game out of 43,680 |

Every game picks a token at random and makes a new AES-256-GCM key, and every encrypted response has a
new 96-bit IV. The program sends a guess and receives one number: the length of the response in bytes
after gzip and AES-GCM. It never receives the text, the ciphertext or the key. A game is won only when
the program returns exactly the secret token, as text.

| Call | What it returns |
| --- | --- |
| `oracle.info()` | the four candidates, or the word list and the shape of a token |
| `oracle.measure(guess)` | the length when token and guess are compressed together |
| `oracle.measure_separated(guess)` | the length with separate gzip dictionaries for token and guess, the fixed version |

Only `measure()` uses up measurements. The other two calls are free, up to 100 together in one game.

The page counts wins over 10 to 20 fresh games and shows the success rate with a 95% interval.
Predicted results:

- The two worked solutions win every game, because the right guess gives the shortest result. The
  second one needs 16 + 15 + 14 + 13 = 58 measurements.
- The starters win none. A program that takes the longest result wins none in the first exercise.
- With `measure_separated()` all guesses that these programs compare have the same length. The first
  solution then wins about 1 game in 4 and the second one about 1 game in 43,680.

Separate dictionaries stop only references between the token and the guess. They do not hide lengths in
general. With zlib 1.3, 160 of the 43,680 tokens make every result of `measure_separated()` 2 bytes shorter,
because three characters appear twice in the token itself, such as `K-L` in `DUCK-LAMB-MINK-LION-7`.
This does not change the predicted results above.

The browser tests check these results in Chromium. For the second exercise, all 43,680 tokens were also
tested one by one with three gzip programs: Chromium's zlib (as built into Node.js 22), zlib 1.3 and zlib-ng 2.3.3.
The method of the worked solution finds every one of them. Another gzip program can give other lengths,
so this is a measured result for these three programs and not a proof for every browser.

An exception, a wrong return type, too many calls or a timeout stops the run as an error and is never
counted as a win. The result is about this lab's small invented response and its public lists. It does
not mean that AES-GCM is broken, and it does not say how well such an attack works on a real website.
The attack idea is described in [RFC 7457 §2.6](https://datatracker.ietf.org/doc/html/rfc7457#section-2.6)
(CRIME, TIME and BREACH), and the replacement of repeated text in
[RFC 1951 §2](https://datatracker.ietf.org/doc/html/rfc1951#section-2).

The response, gzip and AES-GCM are the lab's own code in `src/crypto/oracle.ts`. The rules of the game
are in `src/challenge/token-recovery.ts`. Python runs in the browser with Pyodide, which is served
from this site and is loaded only when you first run a program.

**Python kit.** The panel links to `compression-leak-python-kit.zip`, which plays the same games on your
own computer. It needs Python 3.10 or newer and nothing else. Its source is in
[`python/`](python/), with its own [README](python/README.md).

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

## Build & Verify

The suite checks real gzip bytes, two official NIST AES-256-GCM known-answer cases for SP 800-38D -- Example #1's tag over an empty plaintext, and Example #2's ciphertext and tag asserted separately over 64 bytes, ciphertext size including the 16-byte tag, genuine decrypt-and-authenticate, secret-dependent size measurements, defenses in this fixture, malformed guesses and unsupported modes. Browser tests exercise the rendered leak and mitigations.

| Command | What it checks |
| --- | --- |
| `npm test` | 22 unit tests (12 of them for the Challenge game) and 11 tests for the Python kit |
| `npm run test:a11y` | 22 browser tests in Chromium, 14 of them for the Challenge: both starters, solutions and controls, broken rules, shared links, and accessibility at three widths |
| `npm run test:challenge-mutations` | puts 57 deliberate mistakes into the Challenge game, one at a time, and requires the named test to fail for each. The result is in `mutation-evidence-challenge.json` |

The expected lengths in `python/fixtures/token-recovery.json` were made with GNU gzip and the Python
package `cryptography`, not with this lab's code. The unit tests and the kit tests both compare with them.

CI runs Vitest and Playwright, checks the production build, and refuses deployment on failures. After the Pages publish step, a fresh HTTP GET must return `deployment.json` identifying the exact `GITHUB_SHA` and GitHub repository, and a second GET must return HTML containing the app mount. The hosted source SHA is **deployed build identity evidence**, not a cryptographic security proof. Full negative-claim and mutation-test compliance remains subject to independent review.

## Research update — 15 November 2026

[Criminology: Refined Techniques for Compression Side-Channel Attacks](https://eprint.iacr.org/2026/1972) (Song, Mareková and Paterson, IACR ePrint 2026/1972, full version of a paper to appear at ACM CCS 2026) presents telescoping, chaining and collision-based amplification techniques that make DEFLATE compressed-length differences grow roughly linearly with query length, composes them into "CRIME automata" — crafted query strings that steer the compressor's internal state — and reports recovering a 32-byte alphanumeric secret cookie with 214.9 queries on average under uniform-length noise of up to 100 B, which the authors present as overcoming existing noise-based countermeasures such as random padding. This lab demonstrates none of the noise or padding mitigations that amplification targets, and its two comparisons sit on either side of the paper's §2.3: disabling compression is that section's default, its review of mitigations being framed for the case where "disabling compression altogether proves to be too costly"; separate gzip contexts for the secret and the reflected guess match the "separating secrets" option that review says can mitigate or potentially eliminate the side channel, with the caveats there that identifying and separating secrets is error-prone in real systems and that separately compressed secrets can still leak when different users' secrets share one plaintext. The page implements none of the paper's amplification or automata; a single sample or tied lengths remain inconclusive here, and this fixture is no evidence about how the paper's techniques perform against any real system.

## Further reading

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **Compression leaks plaintext through length.** John Kelsey. Compression and Information Leakage of Plaintext. Fast Software Encryption (FSE 2002), LNCS 2365, Springer, 2002, pp. 263-276. [doi:10.1007/3-540-45661-9_21](https://doi.org/10.1007/3-540-45661-9_21). Studies how compressing data before encrypting it lets the length of the ciphertext leak information about the plaintext: the signal that Exhibit 1 measures and that the Challenge uses to recover a token.
- **CRIME, TIME and BREACH in the TLS attack summary.** Y. Sheffer, R. Holz, P. Saint-Andre. Summarizing Known Attacks on Transport Layer Security (TLS) and Datagram TLS (DTLS). RFC 7457, 2015. [doi:10.17487/RFC7457](https://doi.org/10.17487/RFC7457). Summarizes published attacks on TLS and DTLS; its section 2.6 on the compression attacks CRIME, TIME and BREACH is where the Challenge points for the attack idea.
- **Amplified compression side-channel attacks on DEFLATE.** Yuanming Song, Lenka Mareková, Kenneth G. Paterson. Criminology: Refined Techniques for Compression Side-Channel Attacks. ACM SIGSAC Conference on Computer and Communications Security (CCS 2026), 2026, pp. 4357-4371. [doi:10.1145/3830454.3846748](https://doi.org/10.1145/3830454.3846748). Builds query strings that steer DEFLATE, the compression method inside gzip, so that compressed-length differences grow linearly with the length of the query, where earlier work saw a few bits or bytes, and uses them to defeat noise-based countermeasures. This lab shows only the plain, unamplified signal.
- **Compression side channel on encrypted databases.** Mathew Hogan, Yan Michalevsky, Saba Eskandarian. DBREACH: Stealing from Databases Using Compression Side Channels. 2023 IEEE Symposium on Security and Privacy, 2023, pp. 182-198. [doi:10.1109/sp46215.2023.10179359](https://doi.org/10.1109/sp46215.2023.10179359). Extracts secret strings from compressed and encrypted tables in MariaDB, MySQL and MongoDB using only approximate ciphertext sizes taken from file sizes on disk; the leak of this lab, outside the web and with noisy lengths.
- **Keeping secret and attacker data apart in compression.** Taegeun Moon, Hyoungshick Kim, Sangwon Hyun. Mutexion: Mutually Exclusive Compression System for Mitigating Compression Side-Channel Attacks. ACM Transactions on the Web 16(4), 2022, pp. 1-20. [doi:10.1145/3532850](https://doi.org/10.1145/3532850). Compresses a whole web page but allows no matches between secret data and user-controlled data, which prevents compression side-channel attacks that rely on user-controlled data at almost the compression ratio of zlib; a finer form of the separate dictionaries of Exhibit 2 and measure_separated().
- **Hiding message lengths with padding.** Jean Paul Degabriele. Hiding the Lengths of Encrypted Messages via Gaussian Padding. ACM SIGSAC Conference on Computer and Communications Security (CCS 2021), 2021, pp. 1549-1565. [doi:10.1145/3460120.3484590](https://doi.org/10.1145/3460120.3484590). A formal treatment of length hiding: against an attacker who sees many ciphertexts, Gaussian padding hides lengths better than uniform padding, confirmed in experiments on the CRIME/BREACH attack. This lab adds no padding, which is why Exhibit 3 warns that lengths still leak without compression.
- **AES component.** National Institute of Standards and Technology (US). Advanced Encryption Standard (AES). FIPS 197, updated 2023. [doi:10.6028/NIST.FIPS.197-upd1](https://doi.org/10.6028/NIST.FIPS.197-upd1). The defining AES construction specification for the component named in the lab.
- **GZIP format reference.** P. Deutsch. GZIP file format specification version 4.3. RFC 1952, 1996. [doi:10.17487/RFC1952](https://doi.org/10.17487/RFC1952). The lossless compression file-format specification; an Informational RFC.

<!-- END GENERATED FURTHER READING -->

The page and this list share `src/reading.json`. Run `npm run reading:write` in the application directory after editing it; the build runs `npm run reading:check`. [The verification record](docs/doi-verification.json) records bibliographic metadata and editions. Existing cryptographic code and dated research claims are unchanged.

## Related demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [AES Modes](https://systemslibrarian.github.io/crypto-lab-aes-modes/)
- [Protocol Compose](https://systemslibrarian.github.io/crypto-lab-protocol-compose/)
- [Order Leak](https://systemslibrarian.github.io/crypto-lab-order-leak/)

<!-- END GENERATED RELATED DEMOS -->

---

*One of the browser demos in the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*
