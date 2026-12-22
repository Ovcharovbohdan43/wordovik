import type { Logger } from "drizzle-orm";
import { MemoryKeyValueStore } from "@/lib/kv/memory";
import { getDashboardData } from "@/modules/dashboard/queries";
import { getProgressData } from "@/modules/progress/queries";
import { generateWeeklyReport, getReportStatus, listReports } from "@/modules/reports/service";
import { FakeReportWriter } from "@/modules/reports/writer";
import { getTrainerState } from "@/modules/translation-tenses/trainer-state";
import { FakeWordDescriber } from "@/modules/words/describer";
import { FakeDictionaryClient } from "@/modules/words/dictionary";
import { importWords, wordId } from "@/modules/words/list";
import { closeWordReports, listOpenWordReports, reportWord } from "@/modules/words/reports";
import { addMyWord, buildSession, getWordsOverview, listMyWords, recordReview } from "@/modules/words/service";
import { FakeWordTranslator } from "@/modules/words/translator";
import { createTestDb, createTestUser } from "../helpers/db";

/**
 * PGlite (tests) accepts raw Date parameters; postgres-js (production) throws on them. This guard
 * runs the app's queries and fails if any query would hand a Date object to the driver.
 */
it("no query sends a raw Date parameter to the driver", async () => {
  const offenders: string[] = [];
  const logger: Logger = {
    logQuery(query, params) {
      if (params.some((p) => p instanceof Date)) offenders.push(query);
    },
  };
  const db = await createTestDb({ logger });
  await createTestUser(db, "u1");
  await importWords(db, [{ lemma: "cat", pos: "noun", level: "A1", example: "The cat sleeps." }]);
  const now = new Date("2026-12-20T10:00:00Z");
  const deps = {
    db,
    store: new MemoryKeyValueStore(),
    translator: new FakeWordTranslator(),
    dictionary: new FakeDictionaryClient(),
    describer: new FakeWordDescriber(),
    limits: { dailyBudgetUsd: 1 },
    now: () => now,
  };

  const session = await buildSession(deps, { userId: "u1", locale: "ru", level: "A1" });
  await recordReview(deps, { userId: "u1", wordId: Object.keys(session.words)[0]!, correct: true, direction: "forward" });
  await getWordsOverview(db, "u1", "A1", now);
  await getDashboardData(db, { userId: "u1", locale: "ru", now });
  await getProgressData(db, { userId: "u1", now });
  await addMyWord(deps, { userId: "u1", text: "kettle", locale: "ru" });
  await listMyWords(db, "u1", "ru");
  const reportDeps = { db, store: deps.store, writer: new FakeReportWriter(), access: {}, limits: { dailyBudgetUsd: 1 } };
  await getReportStatus(reportDeps, "u1", now);
  await generateWeeklyReport(reportDeps, { userId: "u1", locale: "ru", now }).catch(() => {}); // not eligible: still runs the queries
  await listReports(db, "u1");
  await getTrainerState(db, "u1", now);
  await reportWord(db, { userId: "u1", wordId: wordId("cat", "noun"), locale: "ru", reason: "translation", comment: "x" });
  await closeWordReports(db, (await listOpenWordReports(db)).map((r) => r.id), "fixed");

  expect(offenders).toEqual([]);
});
