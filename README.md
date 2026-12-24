# Wordovik

Тренажёр английских времён для русско- и украиноязычных: перевод предложений на английский с разбором ошибок от Claude Haiku 5.5 и справочником времён на `ru` и `uk`.

План и архитектурные решения: [MASTER_PLAN.md](MASTER_PLAN.md).

## Быстрый старт

```bash
npm install
cp .env.example .env          # вписать ANTHROPIC_API_KEY и BETTER_AUTH_SECRET
npm run bank:import           # загрузить банк упражнений в локальную БД
npm run dev                   # http://localhost:3000
```

Локально БД это PGlite (встроенный Postgres) в `.data/pglite`, миграции применяются автоматически. Redis не нужен: без `UPSTASH_*` используется хранилище в памяти.

## Команды

| Команда | Что делает |
|---|---|
| `npm run dev` | Dev-сервер |
| `npm test` / `npm run test:coverage` | Юнит- и интеграционные тесты (ИИ замокан, бесплатно) |
| `npm run test:e2e` | Playwright: in-memory БД, фейковый проверяющий |
| `npm run lint` / `npm run typecheck` | Линтер и типы |
| `npm run db:generate` | Новая миграция после правки `src/lib/db/schema.ts` |
| `npm run db:migrate` | Применить миграции к `DATABASE_URL` (шаг деплоя для Postgres) |
| `npm run eval:checker [-- uk]` | Оценка качества проверки на реальном API (центы) |
| `npm run content:reference` | Сгенерировать недостающие страницы справочника |
| `npm run content:topics` | Сгенерировать недостающие статьи справочника по темам A1-C2 (сначала ru, затем uk из того же JSON) |
| `npm run bank:generate -- plan --round 4` | Бесплатно: сколько запросов будет отправлено и их предельная цена |
| `npm run bank:generate -- run --round 4` | Платно: дополнить банк (генерация и проверка вторым проходом), не дороже `BANK_BUDGET_USD` (10) |
| `npm run bank:audit` | Бесплатная проверка банка: форма времени, дубли, мусор (без БД и ИИ) |
| `npm run bank:import` | Импортировать банк в БД (с PGlite сначала остановите dev-сервер) |
| `npm run words:build` | Собрать списки слов из бесплатных CEFR-словарей в `data/cefr/` (нужен `pip install wordfreq`) |
| `npm run words:examples` | Дописать примеры предложений для новых слов (Opus, Batch API) |
| `npm run words:audit` | Проверить и исправить переводы всех слов и примеров на ru и uk (Opus, Batch API), отчёт в `.data/translation-audit/` |
| `npm run words:reports` | Жалобы пользователей на карточки слов («Нашли ошибку?»): список открытых; `close <id,id> fixed` закрывает исправленные |
| `npm run words:import [-- --prune]` | Импортировать списки слов в БД (`--prune` удаляет слова, которых больше нет в списках) |
| `npm run words:enrich [-- A1]` | Заранее загрузить транскрипцию, озвучку (Free Dictionary API) и переводы ru/uk (Haiku) |
| `npm run library:build [-- --offline]` | Бесплатно: субтитры и превью видео (NASA, Wikimedia Commons), транскрипции всех слов раздела «Чтение и видео» (CMU Pronouncing Dictionary). После нового текста хватит `--offline` |
| `npm run report:preview -- --email <почта> [--week last] [--locale uk] [--delete]` | Написать отчёт за неделю сейчас, без порога активности (1 запрос к ИИ) |

## Структура

```
src/
  app/[locale]/           страницы (справочник статический, тренажёр и прогресс динамические)
  app/api/                attempts, exercises/next, auth
  modules/tenses/         список времён, якоря справочника
  modules/translation-tenses/
    service.ts            проверка: точное совпадение -> кеш -> лимиты -> ИИ
    checker.ts            порт AnswerChecker: Claude и фейк
    prompt.ts             статичный системный промпт (prompt caching) + сообщение с данными
    selection.ts          выбор упражнения: слабые времена чаще
    bank.ts               банк упражнений: схема, импорт, очистка
    ui/                   клиентский тренажёр
  modules/words/          изучение слов
    service.ts            занятие: повторения + новые слова уровня, обогащение, ответы, статистика
    srs.ts                интервальное повторение (этапы 0..7, интервалы 1-120 дней)
    dictionary.ts         порт DictionaryClient: Free Dictionary API (ретраи на 429) и фейк
    translator.ts         порт WordTranslator: Haiku (пачки по 25, проверка алфавита) и фейк
    answer.ts             проверка слова, введённого с клавиатуры (регистр, артикли, одна опечатка)
    describer.ts          порт WordDescriber: Haiku определяет форму, уровень и пример для своего слова
    ui/                   выбор уровня, занятие (карточка, тест 1-4, ввод слова), «Мой словарь»
  modules/reports/        еженедельный отчёт (будущая Pro-функция)
    stats.ts              цифры за неделю (пн-вс, UTC): ответы, времена, ошибки, слова, дни
    writer.ts             порт ReportWriter: Haiku пишет разбор от лица преподавателя, и фейк
    service.ts            статус для уведомления (без ИИ) и отчёт по запросу (один раз за неделю)
    ui/                   уведомление «Хотите узнать, как вы продвигаетесь?», страница отчёта
  modules/translator/     встроенный переводчик (DeepL), доступен на любой странице
    deepl.ts              порт TextTranslator: DeepL (ключи ":fx" идут на api-free) и фейк
    service.ts            направление по тексту (кириллица -> EN, иначе EN -> язык интерфейса), кеш 30 дней, лимиты
    ui/                   кнопка в шапке, Alt+T, перевод выделенного текста, «Добавить в мой словарь»
  modules/library/        «Чтение и видео»: тексты и видео, где можно нажать на любое слово
    text.ts               слова, предложения и полное предложение за каждой строкой субтитров
    lemma.ts              начальная форма: went -> go, stopped -> stop, don't -> do
    lookup.ts             перевод слова в контексте (DeepL, без ИИ) и слова словаря, формой которых оно может быть
    ui/                   карточка слова, читалка, плеер с субтитрами и повтором фраз
  modules/billing/        тарифы free/pro и проверка доступа к платным функциям
  lib/{db,kv,ai,auth}     инфраструктура за интерфейсами
  content/reference/      справочник, валидируется Zod: {ru,uk}/*.json (12 времён) и {ru,uk}/topics/*.json (темы)
  modules/grammar/        каталог справочника: уровни A1-C2, темы и времена по порядку изучения
    ui/                   статья темы из блоков: текст, формулы, таблицы, примеры, шкала времени, схема выбора, превращения
  content/library/        тексты A1-C1 (свои), список видео, субтитры cues/*.json, phonetics.json
  content/words/          списки слов {a1..c1}.json: лемма, часть речи, пример, источник
data/cefr/                CEFR-J Wordlist 1.5 и Octanove C1 (лицензии в README папки)
  content/bank/           demo.json и generated/*.json
messages/{ru,uk}.json     строки интерфейса
scripts/                  генерация контента, импорт, миграции, eval
tests/                    helpers, integration, e2e, eval-набор
```

## Деплой (этап 5)

БД в облаке: Supabase Postgres, строка подключения transaction pooler (порт 6543) в `DATABASE_URL`. Таблицы закрыты от REST API Supabase (RLS без политик, миграция `0001`); каждая новая таблица обязана включать RLS, иначе упадёт тест `tests/integration/rls.test.ts`.

`APP_ENV=production` включает строгие проверки: нужен настоящий Postgres в `DATABASE_URL`, `BETTER_AUTH_SECRET`, запрещены `AI_CHECKER=fake`, `DICTIONARY_PROVIDER=fake` и `TRANSLATOR_PROVIDER=fake`. Переводчику нужен `DEEPL_API_KEY`: без него он отвечает «временно недоступен». Без Upstash лимиты и кеш работают только внутри одного инстанса; база, подключённая через Vercel Marketplace, подхватывается сама (`KV_REST_API_URL`, `KV_REST_API_TOKEN`). Функции работают в Лондоне (`vercel.json`), рядом с базой данных.

На Vercel скрипт `vercel-build` сам применяет миграции перед production-сборкой (не в preview). Production-сборка на Vercel падает с понятной ошибкой, если не заданы `BETTER_AUTH_SECRET`, `DATABASE_URL` или публичный `BETTER_AUTH_URL`. Письма (подтверждение адреса, приветствие, сброс и смена пароля; шаблоны в `src/lib/email/letters.ts`, тексты в `messages/*.json` → `emails`) уходят через Resend: `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `EMAIL_FROM`; локально `log` печатает письмо в консоль сервера. Перед запуском заполните `BETTER_AUTH_URL` (адрес сайта, нужен и при сборке), `CONTACT_EMAIL`, по желанию `SENTRY_DSN` и `ALERT_EMAIL`.
