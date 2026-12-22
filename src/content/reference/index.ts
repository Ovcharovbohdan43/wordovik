import type { Locale } from "@/i18n/locales";
import type { TenseId } from "@/modules/tenses/tenses";
import type { TopicId } from "@/modules/grammar/catalog";
import { TenseReferenceSchema, type TenseReference } from "./schema";
import { TopicReferenceSchema, type TopicReference } from "./topic-schema";

export type { TenseReference } from "./schema";
export type { Block, TopicReference } from "./topic-schema";

/** Loads and validates one reference page. Content is bundled JSON, so this is static at build time. */
export async function loadTenseReference(locale: Locale, tenseId: TenseId): Promise<TenseReference> {
  const mod = (await import(`./${locale}/${tenseId}.json`)) as { default: unknown };
  return TenseReferenceSchema.parse(mod.default);
}

/** The article, or null while it is not written yet (the catalog may list topics ahead of their content). */
export async function findTopicReference(locale: Locale, topicId: TopicId): Promise<TopicReference | null> {
  const mod = (await import(`./${locale}/topics/${topicId}.json`).catch(() => null)) as { default: unknown } | null;
  return mod ? TopicReferenceSchema.parse(mod.default) : null;
}

/** Loads and validates one topic article (grammar beyond the tenses). */
export async function loadTopicReference(locale: Locale, topicId: TopicId): Promise<TopicReference> {
  const mod = (await import(`./${locale}/topics/${topicId}.json`)) as { default: unknown };
  return TopicReferenceSchema.parse(mod.default);
}
