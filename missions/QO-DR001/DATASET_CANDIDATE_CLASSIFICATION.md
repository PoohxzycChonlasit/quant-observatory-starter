# QO-DR001 — Dataset candidate classification

## Result

**No `PUBLIC_CANDIDATE` was established in the authorized registry inspection.** The mission's supportable public-candidate count is `0`.

This result means the inspected metadata did not provide enough affirmative evidence to propose a record for historical replay research. It does not mean that all entries are restricted, that no historical data exists elsewhere, or that any referenced artifact was checked.

## Classification rules

| Classification | Required evidence | Reporting decision |
|---|---|---|
| `PUBLIC_CANDIDATE` | Source-declared public or non-protected data class; explicit authorization for the proposed historical replay research use; no applicable prohibition. | None established. No entry identifier, purpose, time value, or artifact reference qualified for publication. |
| `RESTRICTED` | Source-declared protected/restricted class or explicit prohibition of the proposed use. | Never downgraded. Per-entry details, counts, and exclusion reasons are withheld because the source evidence does not establish permission to publish those aggregates. |
| `UNKNOWN` | Missing or ambiguous data class, authorized use, or applicable restriction. | Remains unknown for admission. No public permission is inferred from dataset type, filename, lifecycle, path, or a registry fingerprint. |
| `INVALID` | Malformed JSON, duplicate JSON keys, invalid root/entry structure, or other confirmed structural failure. | The blob parsed as bounded UTF-8 JSON and duplicate-key rejection passed. No raw entry or unverified entry-level diagnostic is published. |

## Evidence and limits

The inspected committed blob is bound by Git blob `0dc0388653122889b7123af591cd08baac1a6ab1` and byte SHA-256 `89acac73f3ee329c4cde5d839024e439346bb3aeb7d51ebf4af66d17d8ab0f54`. The independent read-only reviewer also verified the exact path, revision, blob mode, and size, and found no basis to promote an entry to public eligibility.

The accepted source-side evidence available within this scope does not establish a mapping from the registry's access/use labels to the public-candidate criteria, or permission to publish restricted/unknown aggregates. Accordingly, the report does not state their counts or per-record reasons. This is a disclosure limit; it is not evidence that restricted records are absent.

The registry entry's existence is not proof the referenced dataset exists. No paths were followed, no files were opened, and no dataset bytes, outcomes, candles, events, or runtime information were inspected.
