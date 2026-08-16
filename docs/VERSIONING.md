# Versioning

Canonical machine-readable manifest: `core/version.json`

```json
{
  "coreVersion": "1.0.0",
  "dictionaryVersion": "1.0.0",
  "algorithmVersion": "1.0.0"
}
```

These three versions are independent.

## coreVersion

Semantic version of the public Ambient Signal Core release (`package.json` `version` must match).

Bump when publishing a new core package/release. A documentation-only change may bump `coreVersion` without changing dictionary or algorithm versions.

```bash
npm run version:core -- 1.0.1
```

## dictionaryVersion

Bump only when selection-relevant dictionary state changes:

- entry added, removed, or value changed
- ordering changed
- ID changed
- normalization that alters canonical entries

Metadata-only changes that do not affect selectable contents should not automatically bump `dictionaryVersion` unless the change is technically required.

`core/dictionary/dictionary-v1.meta.json` stores `entriesSha256`, a hash of `id` and `value` lines only. `release:check` fails if that hash changed versus `HEAD` while `dictionaryVersion` did not.

```bash
npm run version:dictionary -- 1.1.0
```

Changing `dictionaryVersion` through that command rewrites dictionary metadata and therefore changes the file SHA-256. Recompute `dictionary-v1.meta.json` `sha256` before release.

## algorithmVersion

Bump only when behavior affecting `PCM bytes -> hash -> uniform index -> selected entry` changes, including:

- hash algorithm
- canonical byte interpretation
- hash-to-index mapping
- rejection-sampling / rehash procedure
- domain separator
- counter encoding
- which sample bytes are included

Documentation-only changes do not bump `algorithmVersion`. Changing `core/src/select.ts` or `core/vectors/test-vectors.json` versus `HEAD` without bumping `algorithmVersion` fails `release:check`.

```bash
npm run version:algorithm -- 1.1.0
```

The reference implementation also hard-codes `ALGORITHM_VERSION` in `core/src/constants.ts`. Keep that constant aligned with `core/version.json`.
