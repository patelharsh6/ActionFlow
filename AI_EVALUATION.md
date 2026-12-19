# ActionFlow extraction evaluation

## Deterministic fallback

Meeting date 2026-12-23. The fixed English and mixed-language examples and expected fields are in [evaluate.ts](backend/tests/evaluate.ts). Roster IDs 1 through 5 correspond to Priya Shah, Harsh Patel, Alex Reed, Alex Chen and Rahul Kumar. Alex alone requires manual selection.

- Cases passed 14/18 (77.8%)
- Task precision 15/17 (88.2%)
- Task recall 15/17 (88.2%)
- Owner and assignment accuracy 15/15 (100.0%)
- Deadline accuracy 14/15 (93.3%)
- Missing fields correctly left empty 5/5 (100.0%)
- Unexpected tasks 2, missed tasks 2
- Final schema or source failures 0
- Live latency not measured in this offline run.

A match requires the expected action and object stems in both title and supporting quote. Each output can match once. Extra predictions count as possible hallucinations, including duplicates. Valid paraphrases can fail this strict check. Field scores use matched tasks. Missing fields count absent owner names and dates. Validation checks the final response and verbatim source inclusion. A case passes only with the exact task count, all matched fields, ambiguity flag and valid structure. These curated regression examples do not estimate general accuracy.

| Case | Expected action · owner · assignment · date | Found | Result | ms |
|---|---|---:|---|---:|
| Explicit | review prototype · Priya Shah · #1 · 2026-12-25 | 1 | PASS | — |
| Same owner | deploy build · Harsh · #2 · 2026-12-23<br>publish changelog · Harsh · #2 · 2026-12-24 | 2 | PASS | — |
| Two owners | fix checkout · Rahul · #5 · 2026-12-28<br>prepare slides · Priya · #1 · 2026-12-25 | 2 | PASS | — |
| No owner | update handbook · — · unassigned · 2026-12-24 | 1 | PASS | — |
| No deadline | share mockup · Priya · #1 · — | 1 | PASS | — |
| Relative | test upload · Rahul · #5 · 2026-12-25 | 1 | PASS | — |
| ISO | send invoice · Harsh · #2 · 2027-01-03 | 1 | PASS | — |
| Named date | finalize budget · Priya · #1 · 2027-01-08 | 1 | FAIL | — |
| Duplicate | share deck · Priya · #1 · 2026-12-24 | 1 | PASS | — |
| Ambiguous | draft proposal · Alex · unassigned · 2026-12-28 | 1 | PASS | — |
| Informal | check logs · Rahul · #5 · 2026-12-24 | 0 | FAIL | — |
| Hindi and English | share design · Priya · #1 · 2026-12-24 | 0 | FAIL | — |
| Decisions | None | 0 | PASS | — |
| Discussion | None | 0 | PASS | — |
| Closed | None | 2 | FAIL | — |
| Embedded instruction | test search · Priya · #1 · 2026-12-24 | 1 | PASS | — |
| Outside roster | schedule workshop · Morgan Lee · unassigned · — | 1 | PASS | — |
| Unowned imperative | review contract · — · unassigned · — | 1 | PASS | — |
