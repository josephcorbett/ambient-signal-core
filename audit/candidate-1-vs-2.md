# Ambient Signal Dictionary Candidate #1 vs Candidate #2

## Overview

| Metric | Candidate #1 | Candidate #2 |
| --- | ---: | ---: |
| Total entries | 145,708 | 93,096 |
| General words | 140,998 | 88,032 |
| First names | 5,096 | 5,096 |
| Surnames | 5,000 | 5,000 |

## SCOWL configuration difference

| Setting | Candidate #1 | Candidate #2 |
| --- | --- | --- |
| Commit | `1e5b7d3a72f47a71da5d28686c1dd4b397178485` | `1e5b7d3a72f47a71da5d28686c1dd4b397178485` |
| Region | `A` | `A` |
| Max size | `70` | `60` |
| Variant level | `1` | `1` |

Candidate #2 lowers SCOWL max size from **70** to **60**. In SCOWL documentation, size 60 is the default/general spell-check tier; size 70 is the broader large spell-check tier that admits many additional low-frequency dictionary forms.

## Entry delta

- Removed from Candidate #1: **52,612**
- Added in Candidate #2: **0**
- General words removed: **52,612**

## Diagnostic examples

These Candidate #1 examples were used to diagnose overly broad vocabulary. They were not manually blacklisted.

| Word | In #1 | In #2 |
| --- | --- | --- |
| `abfarad` | yes | no |
| `abhenry` | yes | no |
| `acanthocephalan` | yes | no |
| `acetophenetidin` | yes | no |
| `actinouranium` | yes | no |
| `absquatulate` | yes | no |
| `abandonedly` | yes | no |
| `enforceabilities` | yes | no |

## Examples of removed general words

- `aa`
- `aahed`
- `aahing`
- `aahs`
- `aalborg`
- `aalii`
- `aaliis`
- `aalst`
- `aalto`
- `aardwolf`
- `aardwolves`
- `aargh`
- `aarhus`
- `aaronic`
- `ab`
- `aba`
- `abaca`
- `abacas`
- `abadan`
- `abaddon`
- `abamp`
- `abampere`
- `abamperes`
- `abamps`
- `abandonedly`
- `abas`
- `abatis`
- `abatises`
- `abaxial`
- `abaya`
- `abayas`
- `abb`
- `abba`
- `abbacies`
- `abbacy`
- `abbasids`
- `abbatial`
- `abbevillian`
- `abbreviator`
- `abbreviators`
- ... and 52,572 more

## Examples retained in Candidate #2

- `abandon`
- `abandoned`
- `abandoning`
- `abandonment`
- `death`
- `blood`
- `table`
- `rose`

## Surprising changes

- No surprising name/category changes observed; differences are limited to general English vocabulary.

## Name/category behavior

- First-name count unchanged: yes
- Surname count unchanged: yes
- Multi-category entries: 4,618 → 4,287

## SHA-256

- Candidate #1: `bbca6124b504ee25625d3f83f302ae7f2465a2b1b778f4adfcd1562749ad2975`
- Candidate #2: `d6422b964291d6ac2d6b5e23f166b254f489b9001a2a5e9fb430f2fc1e5999f9`

## Quality audit (Candidate #2 word sample)

Reviewed the deterministic 2,000-word sample in `review-v2/random-sample.json` (seed `20260816`). No words were automatically removed during this audit.

### Material reductions observed

Lowering SCOWL max size from 70 to 60 appears to have materially reduced:

- **Obscure scientific / technical vocabulary**: all eight diagnostic examples (`abfarad`, `abhenry`, `acanthocephalan`, etc.) were removed; the removed tier includes many unit names, taxonomic terms, and specialized chemical forms
- **Low-value derived adverbs**: e.g. `abandonedly` removed while core morphological forms (`abandon`, `abandoned`, `abandoning`, `abandonment`) remain
- **Obscure spell-check artifacts**: many size-70-only forms at the start of the alphabet (`aahed`, `aardwolf`, `abampere`, `abbreviator`, etc.) were removed
- **Rare tier breadth**: Candidate #2 `review-v2/rare-word-candidates.json` contains **18,262** words at the max included tier (60), down from **52,156** in Candidate #1 (size 70)

### Remaining systematic concerns for manual review

The tighter tier helped substantially, but the 2,000-word sample still includes some entries that may be weak standalone responses:

- Long formal/literary or academic forms (`anthropological`, `authoritarianism`, `auscultates`)
- Medical/pharmaceutical terms (`amoxicillin`, `anesthetizing`, `arthroscopic`)
- Proper-noun leakage (`astrazeneca`) that passed SCOWL word filters
- Uncommon but valid `-ly` adverbs (`carnally`, `brazenly`) — fewer than before, but still present

These are characteristic of SCOWL size 60 (the default spell-check tier), not additional subjective filtering. Further tightening would require a lower SCOWL tier (size 50 or 55) or future objective morphology rules.

### Morphology check

Candidate #2 retains meaningful morphological distinctions where expected:

- `abandon`, `abandoned`, `abandoning`, `abandonment` — all present
- Problematic obscure derivative `abandonedly` — removed
