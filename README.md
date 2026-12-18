# A11yProof

An agent that fixes web accessibility bugs in real source code and shows proof for each fix.

It scans a site in a real browser with axe-core, patches the code in a sandbox, re-scans to confirm the patch worked, and opens a pull request only after a person approves the exact diff (approval is bound to a hash of that diff).

**Status: build step 3 is done (the human gate and the GitHub App code). Steps 4 and 5 are not.** The pitch film, the plan, the written contract and its tests, the loop, the adapters (scanner, re-scanner, sandboxed editor, file ledger, Claude API agent), the gate service with its key tools, and the real PR opener exist, and all tests pass. The GitHub App itself has not been created (a person has to do that), the evaluation and the pilot do not exist, the agent has not been run against any real site or repository, and nothing has been measured. Course project for INFO 7375 (Northeastern), Shubham Bagwe.

**Remediation after step 3 (2026-12-18).** A premortem written after steps 1 to 3 ([docs/PREMORTEM.md](docs/PREMORTEM.md)) led to fixes for private-host and popup handling in the browser adapters, blank-page handling, duplicate pull requests, a moved base branch, a `run_aborted` ledger entry, a conservative content lint and a layout-tolerance ceiling (decisions in [docs/DECISIONS.md](docs/DECISIONS.md), ADR-0013 to ADR-0018). On 2026-12-18 the type check was clean, the default suite (without `test/controlled-failure.test.ts`) passed 987 tests in 25 files, and the opt-in adapter suite with Chromium passed 73 tests in 9 files (counts from that run; the later review fix R-02 added tests that were run in focused form only). All of it ran on local fixtures. The scripted PF-04 test (`test/controlled-failure.test.ts`: a stub model, a fake scanner and fake tools) was run on its own on 2026-12-18 and passed 18 of 18; its record is in [docs/PREMORTEM.md](docs/PREMORTEM.md). That is **not** an experiment with a real model, which has not been run. A code review of the remediation found three Medium issues: R-02 (a private allow-listed origin's own assets ignored the allow-list path prefix) is fixed; R-01 (navigation requests are fetched by the Node process with no check of the resolved address) and R-03 (the content lint judges each replacement, not the resulting diff) are known and not fixed. `maxLayoutDiffRatio` has no value, DNS rebinding and WebRTC are not handled, and nothing has been run against a real site or repository. Opt-in browser tests: `A11YPROOF_ADAPTER_BROWSER=1 npm run test:adapters`.

- Project plan: [docs/PROJECT-BRIEF.md](docs/PROJECT-BRIEF.md)
- Build step 1, the contract and the tests: [docs/CONTRACT.md](docs/CONTRACT.md), [docs/DECISIONS.md](docs/DECISIONS.md), [docs/STEP-1.md](docs/STEP-1.md)
- Build step 2, the loop and the tools: [docs/STEP-2.md](docs/STEP-2.md)
- Build step 3, the human gate and the GitHub App (including how to create the App): [docs/STEP-3.md](docs/STEP-3.md)
- Where the film's numbers come from: [docs/SOURCES.md](docs/SOURCES.md)
- What the pitch film says: [docs/film/README.md](docs/film/README.md) (summary) and [docs/film/beat_sheet.json](docs/film/beat_sheet.json) (full script, beat by beat)

## Run the tests

Node 22 or later. No browser, no network, no API key.

```bash
npm install
npm run test:step1
```

`test:step1` runs the type check and the whole contract suite and exits 0 only if every test is green and none is skipped. Opt-in adapter tests (git sandbox, file ledger, Claude adapter on a stub, and browser tests against local pages) are separate: [docs/STEP-2.md](docs/STEP-2.md). The numbers from the film (for example 80% of held-out violations fixed) are targets, not results; nothing has been measured.

No video or media files are kept in this repo.
