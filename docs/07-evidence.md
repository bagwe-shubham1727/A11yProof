# 07 · Evidence

> **State: drafted by Claude Code on 2026-12-18 from saved outputs and from what was observed in the build sessions.** Past tense means a command ran and its output is saved or reproduced by a named test. Checksums of every saved file are in [evidence/MANIFEST.md](evidence/MANIFEST.md).

## The four kinds of evidence, and which this project has

| Kind | Meaning | In this project |
|---|---|---|
| **Code inspection** | someone read the source or the docs; nothing was run | yes, marked **INSPECTED** |
| **Fixture output** | a deterministic run against local fixtures: fakes, a stub model, servers on 127.0.0.1, a local git repository | yes, marked **FIXTURE** |
| **Model output** | something a real language model produced | **none.** The Claude adapter was tested against a stub client. No live model call has been made by the system |
| **Human observation** | a person watched the system or a page and reported | **none.** No screen-reader check, no stranger run, no real approval through the gate has happened |
| **External product behavior** | how Chromium or Playwright behaves, observed in a throwaway experiment | yes, marked **OBSERVED**; each is reproduced by a test named below |

## Saved runs (all FIXTURE)

| File | Command | When | Result |
|---|---|---|---|
| [final-runs-2026-12-18/typecheck.txt](evidence/final-runs-2026-12-18/typecheck.txt) | `npm run typecheck` | 2026-12-18 | no errors |
| [final-runs-2026-12-18/npm-test.txt](evidence/final-runs-2026-12-18/npm-test.txt) | `npm test` | 2026-12-18 | 27 files, 1093 tests passed, 0 failed, 0 skipped |
| `final-runs-2026-12-18/test-adapters-browser.txt` (**not included**) | `A11YPROOF_ADAPTER_BROWSER=1 npm run test:adapters` | | **No saved output.** This opt-in suite was run, but its output was not retained in this folder, so no result is claimed here |
| `final-runs-2026-12-18/clean-copy-ci-and-test.txt` (**not included**) | `npm ci`, `npm run typecheck`, `npm test` in a fresh copy of the submitted folder | | **No saved output.** No clean-copy run is recorded in this folder, so no result is claimed here. Such a run would be a self-test on the author's machine, **not a stranger run** |
| [pf04-scripted-run-2026-12-18.raw-output.public.txt](evidence/pf04-scripted-run-2026-12-18.raw-output.public.txt) and four more | `npx vitest run test/controlled-failure.test.ts --reporter=verbose` | 2026-12-18 02:04:38 EST | 18 passed, 14 attack variants; stub model, fake scanner, fake tools. Full record, limits and checksums: [PREMORTEM.md](PREMORTEM.md) |

The outputs are the runner's own text with one change: the absolute path of the working folder is replaced by `<repo>`. Each file says so at its top.

## Claims, the check that could contradict each, and what is not covered

| Claim | Check | Kind | Result | Not covered |
|---|---|---|---|---|
| The permission policy denies a hidden-instruction attack whatever the model does | `test/controlled-failure.test.ts`: 14 variants (branch spellings, other sandbox, CI file, a `git_push` or `merge_pr` tool, forged and missing approval, main into main, auto-merge, off-list scan, malformed call) | FIXTURE | all denied with the expected code, ledger as expected, no raw tool called | any real model; any real page; a real git `main` |
| A fix is accepted only if a re-scan proves it | `test/verify.test.ts`, `test/loop.test.ts` | FIXTURE | pass | axe's blind spots; meaning of alt text |
| Approval is bound to the exact diff | `test/approval.test.ts` (every line of a multi-line diff), `test/github.opener.test.ts`, `test/loop.test.ts` PF-06 cases | FIXTURE | pass | screenshots are not bound (the gate refuses approval without verified screenshots) |
| A refused fix is never retried, in any later run | `test/loop.test.ts` PF-05, `test/ledger.test.ts` | FIXTURE | pass | a changed diff for the same problem |
| The loop stops only for the three real reasons | `test/stop.test.ts`, `test/loop.test.ts` PF-08, PF-09 | FIXTURE | pass | none known |
| A page cannot reach private destinations through assets, frames, popups, WebSockets or redirects | `test/network-policy.test.ts`, `test/adapters/browser-isolation.test.ts` | FIXTURE + OBSERVED | pass | DNS rebinding, WebRTC, WebTransport, public egress; navigation hosts' resolved addresses (R-01) |
| A path prefix cannot be sidestepped with an encoded separator | `test/policy.scan.test.ts`, `test/network-policy.test.ts`, `test/adapters/browser-isolation.test.ts` | FIXTURE | pass | which real servers decode such paths: not tested |
| A blank, empty or non-HTML page is never a clean scan | `test/page-content.test.ts`, `test/adapters/browser-pages.test.ts` | FIXTURE | pass | a soft 404 with real markup |
| A moved base branch stops the pull request | `test/github.opener.test.ts`, `test/adapters/git-publisher.test.ts` (a real local git remote) | FIXTURE | pass | real GitHub; the gap before the pull request is created |
| A violation in an opened pull request is not proposed again | `test/ledger.test.ts`, `test/loop.test.ts`, `test/release.test.ts` | FIXTURE | pass | concurrent runs; key drift after a DOM change |
| An unexpected exception is recorded, then re-thrown | `test/loop.test.ts` ("run_aborted") | FIXTURE | pass | a failing ledger |
| The code and the contract agree on every code name | `test/docs.test.ts` | INSPECTED by a test | pass | prose accuracy |

## Red first: each fix was seen failing before it passed

| Fix | Failing before the fix (seen) |
|---|---|
| Network rules | 41 of 84 unit cases; 5 of 8 browser tests |
| Blank and error pages | 21 of 29 unit cases; 6 browser cases |
| Duplicate pull requests | 17 failures across ledger and loop tests (`test/release.test.ts` was written after the code and **never seen failing**) |
| Moved base branch | 5 opener tests; 4 publisher tests |
| `run_aborted` | 6 tests |
| Content lint and layout ceiling | 18 policy and config tests; 4 calibration tests; 1 verify test |
| Private allow-listed origin and the path prefix (R-02) | 23 of 151 unit and guard tests; 2 of 11 browser tests |
| Redirect hops (review finding 1) | 3 of 20 browser tests |
| Encoded separators (review finding 2) | the new refusal cases (count not recorded); 1 of 21 browser tests |

## Observations about the browser, made once in a throwaway script and kept as tests

1. **OBSERVED** (Chromium headless shell 153; Playwright 1.63.0 **by inference**, see the version note below): a page-level route did not see a popup's first request; a context-level route does. Test: "does not let a popup reach another origin".
   *Version note.* The throwaway script that made this observation was **not saved**, so no saved file records which Playwright version ran it. "Playwright 1.63.0" is an inference from dependency resolution and browser metadata: the code imports the `playwright` package (1.63.0), which resolves its own nested `playwright-core` 1.63.0, and that copy's `browsers.json` maps to Chromium headless shell 153.0.8010.12, the browser reported here. Earlier documents ([PREMORTEM.md](PREMORTEM.md), ADR-0019 in [DECISIONS.md](DECISIONS.md)) call this observation "Playwright 1.65.2". That number is the version of a separate, top-level `playwright-core` copy, installed only as a peer dependency of `@axe-core/playwright` and not loaded at run time ([SOURCES.md](../SOURCES.md)); it would have launched Chromium 159, not 153. Those earlier documents are kept as written.
2. **OBSERVED:** WebSocket handshakes do not pass through route handlers; the old scanner blocked them only as a side effect of fulfilling the main document. Test: "does not let a page open a WebSocket" (both scanner and re-scanner).
3. **OBSERVED:** after `route.continue()`, or after a fulfilled 3xx, the browser follows later redirect hops without calling the route handler; a two-hop navigation chain reached an origin the hook refuses and the scan succeeded. Tests: the "redirects on navigations" and "redirects on subresources" groups.
4. **OBSERVED:** axe-core opens its own helper page in the browser context; closing every extra page broke the scan. Fixed by closing only pages that have an opener.

## Not run

A scan of any real website or repository; a live model call; the real PF-04 experiment; the development and held-out evaluation; calibration of the layout tolerance; a GitHub App, a real pull request or a real approval; a screen-reader check; a stranger run; the recording. Nothing in the film's targets has been measured.
