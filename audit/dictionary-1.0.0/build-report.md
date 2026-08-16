# Ambient Signal Dictionary canonical-v1 Build Report

Generated at (UTC): 2026-08-16T20:43:33+00:00

## Summary

- Final entry count: **93,096**
- Dictionary SHA-256: `51e17bfed6c5b5db868554fc7e9cb9f668a75d9390309af93d3bc433172eabb4`
- Ordering rule: `normalized_alphabetical` (zero-based IDs assigned after sort)

## Entries by category

- `first_name`: 5,096
- `surname`: 5,000
- `word`: 88,032

- Multi-category entries: 4,287
- Duplicates merged during category union: 5,032

## Sources

### SCOWL / English Speller Database

- Repository: https://github.com/en-wl/wordlist
- Commit: `1e5b7d3a72f47a71da5d28686c1dd4b397178485`
- Region: `A` (American English)
- Maximum ESDB size tier: `60`
- Variant level: `1`
- Excluded abbreviation POS, special SCOWL categories, and SCOWL usage notes `offensive-1` and `offensive-2`

SCOWL is the primary general-English source. Size 60 is SCOWL's documented default spell-check tier and the largest tier recommended for general spell checking without the broader vocabulary admitted at size 70.

License: permissive ESDB license with upstream notices. See `sources/wordlist/Copyright`. COCA-derived 3-gram data is embedded in ESDB under the contributor's licensed usage; review that notice before commercial redistribution.

### SSA baby names

- URL: https://www.ssa.gov/oact/babynames/names.zip
- License: CC0 / public domain (per data.gov catalog entry)
- Selection uses a union of three reproducible rules:
  - **lifetime_popularity**: Total SSA occurrences across all years and sexes is at least 4000
  - **historical_breadth**: At least 14 distinct decades each with summed SSA occurrences of at least 25
  - **vintage_popularity**: At least 5000 SSA occurrences between 1880 and 1949 inclusive

- SSA candidates parsed: 105,966
- Accepted first names: 5,096

### US Census 2010 surnames

- URL: https://www2.census.gov/topics/genealogy/2010surnames/names.zip
- License: US government work (public domain)
- Selected top 5,000 surnames by published rank/frequency

## English-word filtering

After SCOWL extraction, candidates were normalized to lowercase and filtered with these deterministic rules:

- Minimum length: 2
- Pattern: `^[a-z]+$`
- Reject all-uppercase acronyms
- Reject apostrophe/possessive forms
- Reject a fixed contraction list in `dictionary-builder/contractions.txt`
- Reject SCOWL usage notes `offensive-1` and `offensive-2` (hate-speech slurs)

First names and surnames are also checked against the SCOWL offensive slur list. Names selected from SSA/Census data are rejected when SCOWL marks the identical lowercase token as `offensive-1` or `offensive-2`.

### Rejection counts

- `acronym`: 629
- `possessive_or_apostrophe`: 18,420
- `single_letter`: 52

## Duplicate and category handling

Each unique textual value receives exactly one dictionary slot. Categories are metadata only; they do not duplicate or weight entries.

Examples of merged multi-category entries appear in `review/multi-category.json`.

## Review outputs

- `review/random-sample.json`: deterministic 2,000-entry sample of `word` entries only (seed 20260816)
- `review/longest-entries.json`: 200 longest entries
- `review/rare-word-candidates.json`: accepted words whose minimum SCOWL size equals the configured maximum tier
- `review/rare-word-candidates.json` count: 18,262
- `review/multi-category.json`: all entries with more than one category
- `review/rejected-sample.json`: deterministic sample of rejected English candidates

## Manual review notes

- Inspect `review/rare-word-candidates.json` for size-60 English words that may still feel specialized or obscure.
- Inspect `review/multi-category.json` for values that are common words and also common names/surnames; this overlap is expected and intentional.
- SCOWL includes upstream material from many public-domain word lists plus COCA-derived data; confirm your legal review covers ESDB redistribution in a commercial mobile app.
- SSA and Census name files should be redownloaded for future rebuilds; archive checksums are recorded in `dictionary-build-report.json`.

## Licensing summary for commercial redistribution

| Source | Likely status | Action |
| --- | --- | --- |
| SCOWL / ESDB | Permissive with attribution and upstream notices | Include ESDB copyright/attribution; review COCA-related notice |
| SSA baby names | Public domain / CC0 | Document source; no special restriction expected |
| US Census 2010 surnames | Public domain | Document source; no special restriction expected |
