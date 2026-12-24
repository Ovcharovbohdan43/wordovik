"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { Check, Languages, Loader2, Plus, Volume2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Popover } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/locales";
import { ApiError } from "@/lib/api-client";
import { authClient } from "@/lib/auth/client";
import { translate } from "@/modules/translator/ui/api";
import { addMyWord } from "@/modules/words/ui/api";
import { pronounce } from "@/modules/words/ui/speech";
import { tokenize, wordKey } from "../text";
import type { LookupEntry, LookupResult, Phonetics } from "../types";
import { addDictionaryWord, lookup } from "./api";

interface Tapped {
  /** Tells apart two taps on the same word. */
  id: number;
  element: HTMLElement;
  word: string;
  sentence: string;
}

/**
 * Makes every <Words> inside tappable. One listener serves the whole text; the card with the translation is
 * shown next to the word. `onOpenChange` lets a video pause while the card is open.
 */
export function WordLookup({
  sentences,
  phonetics,
  onOpenChange,
  children,
}: {
  sentences: readonly string[];
  phonetics: Phonetics;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}) {
  const t = useTranslations("library.lookup");
  const [tapped, setTapped] = useState<Tapped | null>(null);
  const nextId = useRef(0);
  const anchor = useMemo(() => ({ current: tapped?.element ?? null }), [tapped]);

  const open = useCallback(
    (element: HTMLElement) => {
      const sentence = sentences[Number(element.dataset.sentence)] ?? "";
      setTapped({ id: ++nextId.current, element, word: element.textContent ?? "", sentence });
      onOpenChange?.(true);
    },
    [sentences, onOpenChange],
  );

  const close = useCallback(() => {
    setTapped(null);
    onOpenChange?.(false);
  }, [onOpenChange]);

  useEffect(() => {
    const element = tapped?.element;
    element?.setAttribute("data-open", "");
    return () => element?.removeAttribute("data-open");
  }, [tapped]);

  function onClick(e: MouseEvent) {
    // Selecting a phrase with the mouse ends in a click too: the translator takes care of selections.
    if (window.getSelection()?.toString().trim()) return;
    const word = wordOf(e.target);
    if (word) open(word);
  }

  function onKeyDown(e: KeyboardEvent) {
    const word = wordOf(e.target);
    if (!word) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      open(word);
    } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      const words = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-word]")];
      const next = words[words.indexOf(word) + (e.key === "ArrowRight" ? 1 : -1)];
      if (next) {
        e.preventDefault();
        next.focus();
      }
    }
  }

  return (
    <>
      {/* The words inside are the controls; this only listens for all of them at once. */}
      <div onClick={onClick} onKeyDown={onKeyDown}>
        {children}
      </div>
      <Popover.Root open={tapped !== null} onOpenChange={(o) => !o && close()}>
        <Popover.Anchor virtualRef={anchor as { current: HTMLElement }} />
        <Popover.Portal>
          {tapped && (
            <Popover.Content
              side="bottom"
              sideOffset={8}
              collisionPadding={12}
              aria-label={t("title", { word: tapped.word })}
              // Another word was tapped: the card moves there instead of closing first.
              onInteractOutside={(e) => wordOf(e.target) && e.preventDefault()}
              onCloseAutoFocus={(e) => {
                e.preventDefault();
                tapped.element.focus({ preventScroll: true });
              }}
              className="z-50 max-h-(--radix-popover-content-available-height) w-[min(22rem,calc(100vw-1.5rem))] overflow-y-auto rounded-3xl border bg-card p-4 text-card-foreground shadow-2xl shadow-black/20 outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
              data-testid="word-card"
              // The translator chip for selected text must not appear over the card.
              data-translator=""
            >
              <WordCard key={tapped.id} word={tapped.word} sentence={tapped.sentence} phonetic={phonetics[wordKey(tapped.word)] ?? null} />
            </Popover.Content>
          )}
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}

function wordOf(target: EventTarget | null): HTMLElement | null {
  return target instanceof Element ? target.closest<HTMLElement>("[data-word]") : null;
}

/** English text whose words can be tapped. `sentence` is the index of the full sentence the text belongs to. */
export function Words({ text, sentence, tabStop = true }: { text: string; sentence: number; tabStop?: boolean }) {
  // One tab stop per sentence, arrows move between words: hundreds of tab stops would trap keyboard users.
  const tokens = tokenize(text);
  const first = tokens.findIndex((x) => x.word);
  return tokens.map((token, i) =>
    token.word ? (
      <span
        key={i}
        role="button"
        tabIndex={tabStop && i === first ? 0 : -1}
        aria-haspopup="dialog"
        data-word=""
        data-sentence={sentence}
        className="cursor-pointer rounded-sm outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring data-open:bg-primary data-open:text-primary-foreground"
      >
        {token.text}
      </span>
    ) : (
      token.text
    ),
  );
}

function WordCard({ word, sentence, phonetic }: { word: string; sentence: string; phonetic: string | null }) {
  const t = useTranslations("library.lookup");
  const { data: session, isPending } = authClient.useSession();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 lang="en" className="text-2xl font-extrabold break-words">
            {word}
          </h2>
          {phonetic && (
            <p className="font-mono text-sm text-muted-foreground" data-testid="word-phonetic">
              {phonetic}
            </p>
          )}
        </div>
        <Button type="button" variant="secondary" size="icon" className="rounded-full" aria-label={t("listen")} onClick={() => pronounce(word, null)}>
          <Volume2 />
        </Button>
        <Popover.Close asChild>
          <Button type="button" variant="ghost" size="icon" className="rounded-full" aria-label={t("close")}>
            <X />
          </Button>
        </Popover.Close>
      </div>
      {session ? <Meaning word={word} sentence={sentence} /> : !isPending && <Invitation />}
    </div>
  );
}

function Invitation() {
  const t = useTranslations("library.lookup");
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-muted/60 p-3 text-sm">
      <p>{t("guest")}</p>
      <div className="flex flex-wrap gap-2">
        <Button asChild size="sm" className="rounded-full">
          <Link href="/sign-up">{t("signUp")}</Link>
        </Button>
        <Button asChild size="sm" variant="outline" className="rounded-full">
          <Link href="/sign-in">{t("signIn")}</Link>
        </Button>
      </div>
    </div>
  );
}

const codeOf = (err: unknown) => (err instanceof ApiError ? err.code : "unknown");

function Meaning({ word, sentence }: { word: string; sentence: string }) {
  const t = useTranslations("library.lookup");
  const tError = useTranslations("translator.errors");
  const locale = useLocale() as Locale;
  const [result, setResult] = useState<LookupResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    lookup(word, sentence, locale).then(
      (r) => !stale && setResult(r),
      (err: unknown) => !stale && setError(codeOf(err)),
    );
    return () => {
      stale = true;
    };
  }, [word, sentence, locale]);

  const failure = error ?? result?.translationError ?? null;
  return (
    <>
      {!result && !error && (
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" /> {t("loading")}
        </p>
      )}
      {result?.translation && (
        <div>
          <p className="text-xs font-medium text-muted-foreground">{t("here")}</p>
          <p className="text-lg font-bold" data-testid="word-translation">
            {result.translation}
          </p>
        </div>
      )}
      {failure && (
        <p role="alert" className="rounded-2xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {tError.has(failure) ? tError(failure) : tError("unknown")}
        </p>
      )}
      {result && <Dictionary word={word} entries={result.entries} />}
      {!error && <SentenceTranslation sentence={sentence} />}
      <p className="text-[0.7rem] text-muted-foreground">{t("credit")}</p>
    </>
  );
}

function Dictionary({ word, entries }: { word: string; entries: LookupEntry[] }) {
  const t = useTranslations("library.lookup");
  const tWords = useTranslations("words");
  const locale = useLocale() as Locale;
  if (!entries.length) {
    return <AddButton label={t("add")} add={() => addMyWord(word.replace(/\u2019/g, "'"), locale)} />;
  }
  return (
    <ul className="flex flex-col gap-2" aria-label={t("dictionary")}>
      {entries.map((e) => (
        <li key={e.id} className="flex flex-col gap-2 rounded-2xl bg-muted/60 p-3" data-testid="word-entry">
          <div>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span lang="en" className="font-bold">
                {e.lemma}
              </span>
              {e.phonetic && <span className="font-mono text-xs text-muted-foreground">{e.phonetic}</span>}
              <span className="text-xs text-muted-foreground">
                {tWords.has(`pos.${e.pos}`) ? tWords(`pos.${e.pos}`) : e.pos}, {e.level}
              </span>
            </div>
            {e.translations.length > 0 && <p className="text-sm">{e.translations.join(", ")}</p>}
          </div>
          <div className="flex items-center gap-1">
            <AddButton label={t("add")} name={e.lemma} added={e.mine} add={() => addDictionaryWord(e.id, locale)} />
            <Button type="button" variant="ghost" size="icon-sm" className="rounded-full" aria-label={`${t("listen")}: ${e.lemma}`} onClick={() => pronounce(e.lemma, e.audioUrl)}>
              <Volume2 />
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function AddButton({ label, name, added = false, add }: { label: string; name?: string; added?: boolean; add: () => Promise<{ lemma: string; phonetic: string | null }> }) {
  const t = useTranslations("library.lookup");
  const tError = useTranslations("library.lookup.addErrors");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ lemma?: string; phonetic?: string | null } | null>(added ? {} : null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      setDone(await add());
    } catch (err) {
      setError(codeOf(err));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <p role="status" className="flex flex-1 items-center gap-1.5 text-sm font-medium text-success">
        <Check className="size-4 shrink-0" aria-hidden="true" />
        {/* A word that was not in the lists: show under which form it was saved. */}
        {done.lemma && !name ? t("addedAs", { word: [done.lemma, done.phonetic].filter(Boolean).join(" ") }) : t("inDictionary")}
      </p>
    );
  }
  return (
    <div className="flex flex-1 flex-col items-start gap-2">
      <Button type="button" size="sm" className="rounded-full" disabled={busy} aria-label={name ? `${label}: ${name}` : undefined} onClick={run}>
        {busy ? <Loader2 className="animate-spin" /> : <Plus />} {label}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {tError.has(error) ? tError(error) : tError("unknown")}
        </p>
      )}
    </div>
  );
}

/** The whole sentence, translated on request. Long ones cost more of the daily allowance, so not by default. */
export function SentenceTranslation({ sentence, onStart }: { sentence: string; onStart?: () => void }) {
  const t = useTranslations("library.lookup");
  const tError = useTranslations("translator.errors");
  const locale = useLocale() as Locale;
  const [state, setState] = useState<{ busy?: boolean; text?: string; error?: string }>({});

  async function run() {
    onStart?.();
    setState({ busy: true });
    try {
      setState({ text: (await translate(sentence, locale)).text });
    } catch (err) {
      setState({ error: codeOf(err) });
    }
  }

  if (state.text) {
    return (
      <div className="border-l-2 border-primary/50 pl-3 text-sm" data-testid="sentence-translation">
        <p lang="en" className="text-muted-foreground">
          {sentence}
        </p>
        <p className="mt-1 font-medium">{state.text}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-2">
      <Button type="button" variant="outline" size="sm" className="rounded-full" disabled={state.busy} onClick={run}>
        {state.busy ? <Loader2 className="animate-spin" /> : <Languages />} {t("sentence")}
      </Button>
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {tError.has(state.error) ? tError(state.error) : tError("unknown")}
        </p>
      )}
    </div>
  );
}
