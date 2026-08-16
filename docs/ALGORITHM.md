# Ambient Signal Algorithm 1.0.0

This is the canonical specification for mapping canonical PCM bytes to one dictionary entry.

The TypeScript implementation in `core/src/select.ts` is the reference implementation for Algorithm 1.0.0. Independent implementations must match its outputs on the public test vectors in `core/vectors/test-vectors.json`.

## What the algorithm does

```
canonical PCM bytes
    -> SHA-256
    -> 256-bit unsigned integer
    -> unbiased mapping into [0, dictionaryEntryCount)
    -> dictionary entry
```

Every dictionary entry has equal theoretical selection probability. Category membership does not change probability. There is no word-frequency weighting, no paranormal-word weighting, no RNG outside this procedure, and no network, clock, device, session, or question-text input.

## Inputs

The only algorithm input is a `Uint8Array` of canonical raw PCM bytes.

- Zero-length input is allowed. SHA-256 of empty bytes is defined.
- Byte interpretation is the raw sequence as provided. The core does not resample, convert endianness, strip headers, or otherwise normalize audio.
- Capturing and canonicalizing microphone PCM is the application's responsibility, not this algorithm's.

## Constants

| Name | Value |
| --- | --- |
| Algorithm version | `1.0.0` |
| Domain separator | UTF-8 bytes of `ambient-signal-select-v1` (24 bytes) |
| Hash | SHA-256 |
| Integer encoding | unsigned big-endian |
| Counter encoding | 32-bit unsigned big-endian |
| Range | `2^256` |

The domain-separator string has fixed length. Combined with the fixed 32-byte digest and 4-byte counter, concatenation is uniquely parseable without length prefixes.

## Procedure

Let `N` be `dictionary.entries.length`. `N` must be greater than 0. Dictionary IDs must equal array indices: `entries[i].id === i`.

```
RANGE = 2^256
LIMIT = floor(RANGE / N) * N
h0    = SHA-256(pcmBytes)          # 32 bytes
H     = uint256_be(h0)
```

`uint256_be` means: treat the 32-byte digest as an unsigned integer, most significant byte first (`digest[0]` is the high byte).

If `H < LIMIT`:

```
index = H mod N
return entries[index]
```

Otherwise the hash is in the biased remainder region of size `RANGE % N`. Discard it and rehash:

```
counter = 1
loop:
    digest = SHA-256( UTF8("ambient-signal-select-v1") || h0 || uint32be(counter) )
    H = uint256_be(digest)
    if H < LIMIT:
        index = H mod N
        return entries[index]
    counter = counter + 1
```

`||` is byte concatenation.

Attempt 0 uses `h0 = SHA-256(pcmBytes)` directly. Attempts `counter >= 1` use the domain-separated rehash above. The first rejected hash therefore produces `counter = 1`, not `0`.

The published `hash` field of a selection result is the lowercase hex encoding of `h0`, not of a later rehash digest. `rejectionCount` is the number of discarded hashes before acceptance (`0` if `h0` was accepted).

## Why not `H mod N` alone

If `2^256` is not divisible by `N`, the residues `0 .. (2^256 % N - 1)` would be slightly more likely under a raw modulo. Rejection sampling removes that bias. For the current canonical dictionary (Dictionary 1.1.0, `N = 93111`), the rejection probability is `(2^256 % N) / 2^256`, which is far below any practical occurrence rate. The procedure is still required for correctness and for other dictionary sizes.

## Algorithm versus dictionary versions

Algorithm 1.0.0 is independent of `dictionaryVersion`.

- Changing the algorithm (hash, rejection procedure, domain separator, counter encoding) requires bumping `algorithmVersion`.
- Changing dictionary contents (entries, order, IDs, values) requires bumping `dictionaryVersion` but does **not** change Algorithm 1.0.0 behavior.
- When `N` changes, the mapping from a fixed PCM byte string to `(dictionaryId, value)` changes even though the procedure is identical.

## Implementation safety limit

The reference implementation aborts if `rejectionCount` exceeds `1_000_000`. That bound cannot be reached in practice for `N << 2^256`. It exists only to fail closed on a broken implementation.

## Explicit non-inputs

The algorithm must not use:

- timestamps
- device identifiers
- network data
- session identifiers
- previous results
- question text
- GPS / location
- category weights
- word-frequency weights
- any RNG other than the SHA-256 / rejection procedure above

## Test vectors

`core/vectors/test-vectors.json` contains fixed PCM inputs (exact bytes or a generation rule) and the required outputs for the **current canonical dictionary release**.

Each vector file records:

- `algorithmVersion` — must match Algorithm 1.0.0 for these vectors
- `dictionaryVersion` — the dictionary release the vectors were generated against
- `dictionarySha256` — SHA-256 of the canonical dictionary file bytes at generation time

When `dictionaryVersion` changes, `N` and therefore expected `dictionaryId` / `value` outputs change for the same PCM input. Regenerate vectors with `npm run vectors:generate` after a dictionary release; do not assume Algorithm 1.0.0 vectors from an older dictionary remain valid.

An independent implementation is compatible with the published vectors if and only if it reproduces every vector output for the dictionary identified by the file's `dictionaryVersion` and `dictionarySha256`.

Run:

```bash
npm test
npm run core:verify
```
