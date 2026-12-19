# ActionFlow extraction evaluation

## Live Gemini check

One synthetic meeting, one generation request, retries disabled. End-to-end extraction took **1,189 ms**. The service used Gemini and returned one decision and three tasks. No fallback, invalid response, invented quote, unexpected task or missed task was observed. A single sample cannot establish typical latency or model accuracy.

Input for 2026-12-23

> We decided to use blue. Priya will share the mockups with Harsh tomorrow. Someone needs to update the handbook. Rahul will not deploy the build. Harsh must send the invoice by January 8, 2027.

| Expected commitment | Expected owner | Expected date | Observed |
|---|---|---|---|
| Share mockups | Priya Shah | 2026-12-24 | Matched |
| Update handbook | Unassigned | None | Matched |
| Send invoice | Harsh Patel | 2027-01-08 | Matched |

Precision 3/3, recall 3/3, owner and assignment 3/3, dates 3/3 and missing fields 2/2. The model identified a recipient separately from the actor and skipped the negated deployment. Scores describe the final pipeline, including server-side checks. To preserve quota, the other examples ran offline.

## Mocked response tests

[Extraction tests](backend/tests/extract.test.ts) inject responses without sending requests to Google. The malformed JSON and invalid schema fixture rejected both attempts. The fabricated source fixture rejected two unsupported quotes. Each returned a labeled fallback. A simulated 429 skipped the retry. A 408 recovered on the second attempt. Tests also check deduplication, invented dates, unsupported owners, cancelled actions and overlapping requests. Deliberately injected failures do not measure the real model’s error rate.

## Deterministic fallback

Run `npm --prefix backend run evaluate` without API credentials. The baseline passed 14/18 examples. Precision and recall were both 15/17, date accuracy 14/15, with two false positives and two misses. Fixes added named dates with a year, speaker-labeled commitments, a limited Hindi-English future-tense pattern and closed-work exclusions. The same fixtures were used for tuning and retesting.

Meeting date 2026-12-23. The fixed English and mixed-language examples and expected fields are in [evaluate.ts](backend/tests/evaluate.ts). Roster IDs 1 through 5 correspond to Priya Shah, Harsh Patel, Alex Reed, Alex Chen and Rahul Kumar. Alex alone requires manual selection.

- Cases passed 18/18 (100.0%)
- Task precision 17/17 (100.0%)
- Task recall 17/17 (100.0%)
- Owner and assignment accuracy 17/17 (100.0%)
- Deadline accuracy 17/17 (100.0%)
- Missing fields correctly left empty 5/5 (100.0%)
- Unexpected tasks 0, missed tasks 0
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
| Named date | finalize budget · Priya · #1 · 2027-01-08 | 1 | PASS | — |
| Duplicate | share deck · Priya · #1 · 2026-12-24 | 1 | PASS | — |
| Ambiguous | draft proposal · Alex · unassigned · 2026-12-28 | 1 | PASS | — |
| Informal | check logs · Rahul · #5 · 2026-12-24 | 1 | PASS | — |
| Hindi and English | share design · Priya · #1 · 2026-12-24 | 1 | PASS | — |
| Decisions | None | 0 | PASS | — |
| Discussion | None | 0 | PASS | — |
| Closed | None | 0 | PASS | — |
| Embedded instruction | test search · Priya · #1 · 2026-12-24 | 1 | PASS | — |
| Outside roster | schedule workshop · Morgan Lee · unassigned · — | 1 | PASS | — |
| Unowned imperative | review contract · — · unassigned · — | 1 | PASS | — |
