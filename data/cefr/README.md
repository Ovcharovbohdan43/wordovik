# CEFR vocabulary sources

Word levels for the vocabulary trainer come from these datasets (via Open Language Profiles,
https://github.com/openlanguageprofiles/olp-en-cefrj):

- **CEFR-J Wordlist, Version 1.5** (A1-B2). Compiled by Yukio Tono, Tokyo University of Foreign Studies.
  Retrieved from http://www.cefr-j.org/download.html. Free for research and commercial use with citation;
  copyright Tono Laboratory, TUFS.
- **Octanove Vocabulary Profile C1/C2, Version 1.0** (C1 used). Octanove Labs, http://www.octanove.com/.
  Licensed under CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/).

`src/content/words/c1.json` adapts the Octanove profile (adds examples and frequency order), so it is
shared under CC BY-SA 4.0 as well. Frequency ranking uses `wordfreq` (Apache-2.0).
Rebuild the lists with `scripts/words/build_lists.py` (see its header).
