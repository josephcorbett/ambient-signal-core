# Local source downloads

This directory is created by `dictionary-builder/build_dictionary.py`.

Do not commit SSA/Census zip archives or the SCOWL git checkout. They are gitignored.

Expected layout after a local build:

```
sources/wordlist/     # git clone of en-wl/wordlist at the pinned commit
sources/ssa/names.zip
sources/census/names.zip
```
