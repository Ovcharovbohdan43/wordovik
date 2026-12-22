"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Copy, Languages, Loader2, Plus, Volume2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/i18n/locales";
import { ApiError } from "@/lib/api-client";
import { authClient } from "@/lib/auth/client";
import { addMyWord } from "@/modules/words/ui/api";
import { pronounce } from "@/modules/words/ui/speech";
import { MAX_TRANSLATE_CHARS, type TranslateResult } from "../types";
import { onOpenTranslator, translate } from "./api";

const LANGS = ["en", "uk", "ru"] as const;

/** The built-in translator: header button, Alt+T or a selection on any page opens it. Signed-in learners only. */
export function Translator() {
  const { data: session } = authClient.useSession();
  if (!session) return null;
  return <TranslatorPanel />;
}

function TranslatorPanel() {
  const t = useTranslations("translator");
  const tWordErr = useTranslations("errors");
  const locale = useLocale() as Locale;
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [result, setResult] = useState<(TranslateResult & { source: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [added, setAdded] = useState<string | null>(null);
  const [selection, setSelection] = useState<{ text: string; x: number; y: number } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const requestId = useRef(0);

  const run = useCallback(
    async (value: string) => {
      const source = value.trim();
      if (!source) return;
      const id = ++requestId.current;
      setBusy(true);
      setError(null);
      setAdded(null);
      setCopied(false);
      try {
        const r = await translate(source.slice(0, MAX_TRANSLATE_CHARS), locale);
        if (id === requestId.current) setResult({ ...r, source });
      } catch (err) {
        if (id !== requestId.current) return;
        const code = err instanceof ApiError ? err.code : "unknown";
        setError(t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.unknown"));
        setResult(null);
      } finally {
        if (id === requestId.current) setBusy(false);
      }
    },
    [locale, t],
  );

  const show = useCallback(
    (value?: string) => {
      setOpen(true);
      setSelection(null);
      if (value?.trim()) {
        const clipped = value.trim().slice(0, MAX_TRANSLATE_CHARS);
        setText(clipped);
        void run(clipped);
      }
      requestAnimationFrame(() => inputRef.current?.focus());
    },
    [run],
  );

  useEffect(() => onOpenTranslator(show), [show]);

  // Alt+T toggles from any page (by key position, so it works on Cyrillic layouts too); Esc closes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === "KeyT") {
        e.preventDefault();
        if (open) setOpen(false);
        else show(selectedText());
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, show]);

  // A small "translate" chip appears next to text selected on the page.
  useEffect(() => {
    const update = () => {
      const sel = window.getSelection();
      const value = sel?.toString().trim() ?? "";
      if (!sel || sel.rangeCount === 0 || !value || value.length > MAX_TRANSLATE_CHARS || isInsideEditableOrPanel(sel.anchorNode, panelRef.current)) {
        setSelection(null);
        return;
      }
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (!rect.width && !rect.height) return setSelection(null);
      setSelection({ text: value, x: Math.min(Math.max(rect.left + rect.width / 2, 70), window.innerWidth - 70), y: rect.bottom + 8 });
    };
    const later = () => setTimeout(update, 0);
    const hide = () => setSelection(null);
    document.addEventListener("mouseup", later);
    document.addEventListener("keyup", later);
    document.addEventListener("touchend", later);
    window.addEventListener("scroll", hide, { passive: true });
    return () => {
      document.removeEventListener("mouseup", later);
      document.removeEventListener("keyup", later);
      document.removeEventListener("touchend", later);
      window.removeEventListener("scroll", hide);
    };
  }, []);

  const englishText = result ? (result.to === "en" ? result.text : result.from === "en" ? result.source : null) : null;
  const langName = (code: string) => t(`languages.${(LANGS as readonly string[]).includes(code) ? code : "other"}`);

  async function copy() {
    if (!result) return;
    await navigator.clipboard?.writeText(result.text).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function addWord() {
    if (!result) return;
    setError(null);
    try {
      const w = await addMyWord(result.source, locale);
      setAdded(w.lemma);
    } catch (err) {
      const code = err instanceof ApiError ? err.code : "unknown";
      setError(tWordErr.has(code) ? tWordErr(code) : tWordErr("unknown"));
    }
  }

  return (
    <>
      <AnimatePresence>
        {selection && !open && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            // Keeps the selection alive: a mousedown would otherwise clear it before the click.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => show(selection.text)}
            style={{ left: selection.x, top: selection.y }}
            className="fixed z-[60] flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-foreground px-3 py-1.5 text-xs font-semibold text-background shadow-lg"
            data-testid="translate-selection"
          >
            <Languages className="size-3.5" aria-hidden="true" /> {t("selection")}
          </motion.button>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {open && (
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="false"
            aria-labelledby="translator-title"
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 320, damping: 28 } }}
            exit={{ opacity: 0, y: 16, transition: { duration: 0.15 } }}
            className="fixed inset-x-3 bottom-3 z-[60] flex max-h-[calc(100dvh-5rem)] flex-col gap-3 overflow-y-auto rounded-3xl border bg-card p-4 shadow-2xl shadow-black/20 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[26rem] sm:p-5"
            data-testid="translator"
          >
            <div className="flex items-center justify-between">
              <h2 id="translator-title" className="flex items-center gap-2 text-base font-bold">
                <Languages className="size-4 text-primary" aria-hidden="true" /> {t("title")}
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t("close")}
                className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            <form
              className="flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void run(text);
              }}
            >
              <Textarea
                ref={inputRef}
                value={text}
                maxLength={MAX_TRANSLATE_CHARS}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    void run(text);
                  }
                }}
                placeholder={t("placeholder")}
                aria-label={t("inputLabel")}
                className="max-h-40 min-h-20 resize-none rounded-2xl"
              />
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground tabular-nums">
                  {t("chars", { count: text.length, max: MAX_TRANSLATE_CHARS })}
                </span>
                {text && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="ml-auto rounded-full"
                    onClick={() => {
                      setText("");
                      setResult(null);
                      setError(null);
                      inputRef.current?.focus();
                    }}
                  >
                    {t("clear")}
                  </Button>
                )}
                <Button type="submit" size="lg" className={text ? "rounded-full px-4" : "ml-auto rounded-full px-4"} disabled={busy || !text.trim()}>
                  {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
                  {busy ? t("translating") : t("translate")}
                </Button>
              </div>
            </form>

            {error && (
              <p role="alert" className="rounded-2xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}

            {result && !error && (
              <section aria-label={t("result")} className="flex flex-col gap-2 rounded-2xl bg-muted/60 p-3" aria-live="polite">
                <div className="text-xs font-medium text-muted-foreground">
                  {t("direction", { from: langName(result.from), to: langName(result.to) })}
                </div>
                <p className="whitespace-pre-wrap text-base font-semibold" data-testid="translation">
                  {result.text}
                </p>
                <div className="flex flex-wrap items-center gap-1">
                  <Button type="button" variant="ghost" size="icon-sm" className="rounded-full" aria-label={copied ? t("copied") : t("copy")} onClick={copy}>
                    {copied ? <Check className="text-success" /> : <Copy />}
                  </Button>
                  {englishText && (
                    <Button type="button" variant="ghost" size="icon-sm" className="rounded-full" aria-label={t("listen")} onClick={() => pronounce(englishText, null)}>
                      <Volume2 />
                    </Button>
                  )}
                  {result.canAddToDictionary && !added && (
                    <Button type="button" variant="outline" size="sm" className="ml-auto rounded-full" onClick={addWord}>
                      <Plus /> {t("addWord")}
                    </Button>
                  )}
                </div>
                {added && <p className="text-sm text-success">{t("added", { word: added })}</p>}
              </section>
            )}

            <p className="text-[0.7rem] text-muted-foreground">
              {t("shortcut")} {t("credit")}.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function selectedText(): string | undefined {
  const sel = typeof window !== "undefined" ? window.getSelection() : null;
  if (!sel || isInsideEditableOrPanel(sel.anchorNode, null)) return undefined;
  return sel.toString().trim() || undefined;
}

function isInsideEditableOrPanel(node: Node | null, panel: HTMLElement | null): boolean {
  const el = node instanceof Element ? node : node?.parentElement;
  if (!el) return true;
  if (panel?.contains(el)) return true;
  return !!el.closest("input, textarea, [contenteditable='true'], [data-translator]");
}
