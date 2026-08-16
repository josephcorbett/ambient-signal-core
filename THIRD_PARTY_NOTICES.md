# Third-party notices

Ambient Signal Core original code, documentation, and packaging are licensed under the MIT License in `LICENSE`.

The canonical dictionary is a generated word list assembled from third-party datasets. Those datasets are **not** relicensed as MIT. Redistribute them only under their own terms.

This file is attribution and source documentation, not a legal opinion.

## SCOWL / English Speller Database (ESDB)

- Project: https://github.com/en-wl/wordlist
- Pinned commit: `1e5b7d3a72f47a71da5d28686c1dd4b397178485`
- Local copy of the upstream copyright file: `licenses/SCOWL-ESDB-Copyright.txt`

ESDB states that it is derived from many sources under a BSD-compatible license and that the combined work is available under an MIT-like license. The upstream `Copyright` file requires that the Kevin Atkinson copyright notice appear in copies and supporting documentation.

The Ambient Signal dictionary is an American English (`A`) generated word list at ESDB size 60. It is not Australian English and is not a size-80+ list. The upstream file says that for an official speller dictionary that is not Australian English, including the notice before the `===` marker is sufficient. The full upstream `Copyright` file is included anyway.

The same upstream file states that Corpus of Contemporary American English (COCA) 3-gram data was used in ESDB, that the 3-gram data is not freely available, and that ESDB's usage is described as being within the rights of an NDA signed when that data was purchased. Review `licenses/SCOWL-ESDB-Copyright.txt` and the ESDB project before commercial redistribution.

WordNet is mentioned by ESDB as a possible additional copyright when distributing the database itself rather than a generated word list. See the upstream file.

## SSA baby names

- Dataset: Baby Names from Social Security Card Applications
- URL: https://www.ssa.gov/oact/babynames/names.zip
- Catalog license URL recorded by the builder: https://creativecommons.org/publicdomain/zero/1.0/

US government statistical data. Documented here as a source; not claimed as original Ambient Signal content.

## US Census 2010 surnames

- Dataset: Frequently Occurring Surnames from the 2010 Census
- URL: https://www2.census.gov/topics/genealogy/2010surnames/names.zip

US government work. Documented here as a source; not claimed as original Ambient Signal content.

## What MIT covers

MIT applies to original Ambient Signal Core software, including:

- the TypeScript reference implementation
- validation and release tooling
- original documentation authored for this repository
- dictionary-generation scripts authored for this repository

MIT does not replace SCOWL/ESDB terms, SSA terms, or Census terms.
