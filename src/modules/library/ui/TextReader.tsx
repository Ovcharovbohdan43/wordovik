"use client";

import { SpeakButton } from "@/components/SpeakButton";
import type { Phonetics } from "../types";
import { WordLookup, Words } from "./WordLookup";

/** `paragraphs` are lists of sentences, each with its trailing space. */
export function TextReader({ paragraphs, phonetics }: { paragraphs: string[][]; phonetics: Phonetics }) {
  const sentences = paragraphs.flat().map((s) => s.trim());
  const firstOf = paragraphs.map((_, i) => paragraphs.slice(0, i).reduce((n, p) => n + p.length, 0));
  return (
    <WordLookup sentences={sentences} phonetics={phonetics}>
      <div className="flex flex-col gap-5" data-testid="reader">
        {paragraphs.map((p, i) => (
          <div key={i} className="flex items-start gap-1">
            <p lang="en" className="min-w-0 flex-1 text-lg leading-loose sm:text-xl sm:leading-loose">
              {p.map((s, j) => (
                <Words key={j} text={s} sentence={firstOf[i]! + j} />
              ))}
            </p>
            <SpeakButton text={p.join("")} />
          </div>
        ))}
      </div>
    </WordLookup>
  );
}
