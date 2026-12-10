# A11yProof

An agent that fixes web accessibility bugs in real source code and shows proof for each fix.

It scans a site in a real browser with axe-core, patches the code in a sandbox, re-scans to confirm the patch worked, and opens a pull request only after a person approves the exact diff (approval is bound to a hash of that diff).

**Status: planned, not built.** Only the pitch film and plan exist. Course project for INFO 7375 (Northeastern), Shubham Bagwe.

- Project plan: [docs/PROJECT-BRIEF.md](docs/PROJECT-BRIEF.md)
- Where the film's numbers come from: [docs/SOURCES.md](docs/SOURCES.md)
- What the pitch film says: [docs/film/README.md](docs/film/README.md) (summary) and [docs/film/beat_sheet.json](docs/film/beat_sheet.json) (full script, beat by beat)

No video or media files are kept in this repo.
