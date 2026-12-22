"""
Builds src/content/words/{a1..c1}.json from the free CEFR datasets in data/cefr/.

- Levels: CEFR-J (A1-B2) and Octanove (C1). C2 is out of scope.
- Order inside a level: everyday frequency (wordfreq), function words a bit later
  (learners meet them in grammar anyway), articles dropped (nothing to translate).
- Words already in the lists keep their example sentence (and so their progress: ids are lemma|pos).
  Earlier AI-picked words that the datasets lack are kept at their level, after the dataset words.
- New words get no example yet: `npm run words:examples` fills them in.

  python -m pip install wordfreq
  python scripts/words/build_lists.py
"""
import csv
import json
import re
from pathlib import Path

from wordfreq import zipf_frequency

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "data" / "cefr"
OUT = ROOT / "src" / "content" / "words"
LEVELS = ["A1", "A2", "B1", "B2", "C1"]
POS_MAP = {
    "modal auxiliary": "verb", "be-verb": "verb", "do-verb": "verb", "have-verb": "verb", "vern": "verb",
    "noun": "noun", "verb": "verb", "adjective": "adjective", "adverb": "adverb", "preposition": "preposition",
    "pronoun": "pronoun", "conjunction": "conjunction", "determiner": "determiner", "number": "number",
    "interjection": "interjection",
}
FUNCTION_POS = {"preposition", "pronoun", "conjunction", "determiner"}
# CEFR-J lists inflected forms of be/do/have (is, was, has...) as separate rows: keep the base verbs only.
AUX_POS = {"be-verb": "be", "do-verb": "do", "have-verb": "have"}
SKIP = {"a", "an", "the", "damn"}
SKIP_HEADWORDS = {"a.m./A.M./am/AM", "p.m./P.M./pm/PM"}
# Letters, spaces, hyphens, apostrophes; capitals allowed (Monday, April, TV, T-shirt).
LEMMA_RE = re.compile(r"^[A-Za-z][A-Za-z' -]*[A-Za-z]$|^[A-Za-z]$")


def pick_variant(headword: str) -> str | None:
    """'colour/color' -> 'colour', 'Mr./Mr' -> 'Mr'; time abbreviations are skipped."""
    if headword in SKIP_HEADWORDS:
        return None
    for v in (v.strip() for v in headword.split("/")):
        if "." not in v and LEMMA_RE.match(v):
            return v
    return None


def load(path: Path, source: str, levels: set[str]):
    for row in csv.DictReader(path.open(encoding="utf-8")):
        raw_pos = row["pos"].strip()
        level, pos = row["CEFR"].strip(), POS_MAP.get(raw_pos)
        lemma = pick_variant(row["headword"].strip())
        if raw_pos in AUX_POS and lemma != AUX_POS[raw_pos]:
            continue
        # Abbreviations (IT, TV, DNA) are looked up lowercase by dictionaries ("it") and get wrong audio.
        is_abbreviation = lemma is not None and len(lemma) > 1 and lemma.replace(" ", "").isupper() and lemma != "OK"
        if level in levels and pos and lemma and lemma not in SKIP and not is_abbreviation:
            yield {"lemma": lemma, "pos": pos, "level": level, "source": source}


def main():
    previous = {}
    for level in LEVELS:
        f = OUT / f"{level.lower()}.json"
        if f.exists():
            for item in json.loads(f.read_text(encoding="utf-8")):
                previous[(item["lemma"], item["pos"])] = item

    items, seen = [], set()
    datasets = list(load(SRC / "cefrj-vocabulary-profile-1.5.csv", "cefrj", {"A1", "A2", "B1", "B2"}))
    datasets += list(load(SRC / "octanove-vocabulary-profile-c1c2-1.0.csv", "octanove", {"C1"}))
    # Lowest level wins when a word is listed twice.
    datasets.sort(key=lambda i: LEVELS.index(i["level"]))
    for item in datasets:
        key = (item["lemma"], item["pos"])
        if key in seen:
            continue
        seen.add(key)
        old = previous.get(key)
        if old and old.get("example"):
            item["example"] = old["example"]
        items.append(item)
    kept_ai = 0
    for key, old in previous.items():
        # Only words the content model picked earlier; dataset rows dropped by the filters stay dropped.
        if key not in seen and old.get("example") and old.get("source", "ai") == "ai":
            seen.add(key)
            items.append({**old, "source": old.get("source", "ai")})
            kept_ai += 1

    def rank_key(i):
        z = zipf_frequency(i["lemma"], "en") - (1.5 if i["pos"] in FUNCTION_POS else 0)
        # wordfreq ignores case: "May" would count as the modal "may". Names of months, days etc. go later.
        if i["lemma"][0].isupper() and i["lemma"] != "I":
            z -= 1.5
        return (i["source"] == "ai", -z, i["lemma"])

    lower_levels: set[str] = set()
    for level in LEVELS:
        level_items = sorted((i for i in items if i["level"] == level), key=rank_key)
        # Another sense of a word already met (can: modal at A1, noun "a can" at A2; last: adjective
        # and adverb) is rarer than the spelling's frequency suggests: it goes to the end of the level.
        firsts, repeats, lemmas = [], [], set(lower_levels)
        for i in level_items:
            (repeats if i["lemma"] in lemmas else firsts).append(i)
            lemmas.add(i["lemma"])
        lower_levels |= lemmas
        level_items = firsts + repeats
        ordered = [{k: i[k] for k in ("lemma", "pos", "level", "example", "source") if k in i} for i in level_items]
        (OUT / f"{level.lower()}.json").write_text(json.dumps(ordered, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        with_example = sum(1 for i in ordered if "example" in i)
        print(f"{level}: {len(ordered)} words ({with_example} with examples)")
    print(f"kept {kept_ai} earlier AI-picked words not in the datasets")


if __name__ == "__main__":
    main()
