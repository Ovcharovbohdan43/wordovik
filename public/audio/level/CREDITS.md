# Recordings of the level test

All clips of FLEURS and Tatoeba are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). They were changed:
silence was cut, the loudness was evened out, clips for A1 and A2 were slowed down, and the files were converted to MP3.

| Source | Speakers | Link |
| --- | --- | --- |
| FLEURS (Google), `en_us`, dev split | volunteers of the data set | https://huggingface.co/datasets/google/fleurs |
| Tatoeba | Them | https://tatoeba.org/en/audio/of/Them |
| Tatoeba | rul | https://tatoeba.org/en/audio/of/rul |

Which clip comes from where is written in `src/modules/level-test/bank/listening.ts`.

## Talks

The talks listed in `src/modules/level-test/bank/talk-audio.json` were written for this test and voiced by an AI model
(OpenAI `gpt-4o-mini-tts`, `npm run talks:voice`). They are not human voices; the page of the test says so.
