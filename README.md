# A11yProof

An agent that fixes web accessibility bugs in real source code and shows proof for each fix.

It scans a site in a real browser with axe-core, patches the code in a sandbox, re-scans to confirm the patch worked, and opens a pull request only after a person approves the exact diff (approval is bound to a hash of that diff).

**Status: planned, not built.** The pitch film, the plan, and (build step 1) the written contract and its tests exist. The agent itself does not. Course project for INFO 7375 (Northeastern), Shubham Bagwe.

- Project plan: [docs/PROJECT-BRIEF.md](docs/PROJECT-BRIEF.md)
- Build step 1, the contract and the tests: [docs/CONTRACT.md](docs/CONTRACT.md), [docs/DECISIONS.md](docs/DECISIONS.md), [docs/STEP-1.md](docs/STEP-1.md)
- Where the film's numbers come from: [docs/SOURCES.md](docs/SOURCES.md)
- What the pitch film says: [docs/film/README.md](docs/film/README.md) (summary) and [docs/film/beat_sheet.json](docs/film/beat_sheet.json) (full script, beat by beat)

## Step 1: run the tests

Node 22 or later. No browser, no network, no API key.

```bash
npm install
npm run test:step1
```

Most tests are **red on purpose**: the agent is not written, and every behaviour is a stub that throws `NOT_IMPLEMENTED`. `test:step1` exits 0 only if every red test is red for that reason. Details, and which tests are green: [docs/STEP-1.md](docs/STEP-1.md). The numbers from the film (for example 80% of held-out violations fixed) are targets, not results; nothing has been measured.

No video or media files are kept in this repo.
