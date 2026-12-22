# UI refinement verification (22 Dec 2026)

Comparison uses the prior v2 static build and final v2.1 static build, identical synthetic seed on the same day, fresh Chromium 141 browser contexts, local HTTP server, same viewport. Three loads per viewport; no network throttling. Local timings vary with computer load and do not establish production network latency.

| Measure | Before | After |
|---|---:|---:|
| Initial transferred resource bytes | 292,176 | 246,290 |
| Reduction | — | 15.7% |
| Initial main JavaScript (uncompressed Vite output) | 276.95 kB | 225.68 kB |
| Main JavaScript (gzip estimate) | 81.96 kB | 70.31 kB |
| Desktop overview content height (1280 × 800) | 1095 px | 814 px |
| Mobile overview content height (390 × 844) | 1554 px | 1550 px |
| Median desktop FCP (3 runs) | 756 ms | 684 ms |
| Median mobile FCP (3 runs) | 1084 ms | 464 ms |

The initial payload excludes the lazy demo action validation chunk; that chunk loads only on first mutation. No new application runtime dependencies or external assets. The layout intentionally replaces horizontal mobile tables with labeled records; the user can reach actions without swiping a clipped table. Browser test verified widths 390, 768, 1280 and 1600 without horizontal page overflow.

## Tests
- 13/13 existing domain and security tests passed; authentication, role boundaries, CSRF, invalid input, audit, expiry and revocation, lead conversion and SQLite persistence unchanged.
- Secure browser test passed: real local login, save lead, follow-up, conversion, audit, logout, viewer access, no browser-local business data.
- Demo browser test passed: client, inventory, order, payment, refresh persistence, stock, CSV and mobile navigation.
- Final UX browser test passed: task queue deep links, Ctrl+K record search, Escape, board/list filter continuity, reset filters, mobile edit action, four viewport widths and no page errors.
- Final typecheck, lint, demo build and secure build passed.
- Screens reviewed with fresh seed at 1280px and 390px. No public authenticated server exposure; private preview uses demo records only.

Open reference reading and decisions in DESIGN.md. No externally sourced code or scripts incorporated.

## Version 2.2 motion and record context
- 12 domain tests + 2 server security tests passed; the new test checks client isolation, computed amounts, chronological activity, linked lead history, and empty records.
- Existing demo flow, authenticated UI flow and expanded UX suite all passed using the repository's local Chromium regression harness. The expanded checks covered client profile navigation, relevant orders/invoices only, activity search, preselected order client, system reduced-motion preference, 390/768/1280/1600 widths, keyboard search and existing lead views. Authenticated test verified client-linked follow-up history and hidden client edit/new-order actions for viewer access.
- Typecheck, lint, static build and secure build passed.
- Vite main JS grew from 225.68 kB to 231.96 kB (about 6.3 kB, 2.8%, uncompressed build output); gzip estimate 70.31 to 71.87 kB. No animation library or new runtime dependency. This is build size, not a measured production latency result. No new end-to-end latency benchmark was run.
- Managed interactive preview/browser route timed out twice; regression harness successfully exercised the local built app, but live visual inspection of the hosted update is not verified.
