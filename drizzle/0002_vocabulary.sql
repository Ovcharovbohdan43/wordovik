CREATE TABLE "user_word" (
	"user_id" text NOT NULL,
	"word_id" text NOT NULL,
	"stage" integer DEFAULT 0 NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	"reps" integer DEFAULT 0 NOT NULL,
	"lapses" integer DEFAULT 0 NOT NULL,
	"streak" integer DEFAULT 0 NOT NULL,
	"introduced_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_reviewed_at" timestamp with time zone,
	CONSTRAINT "user_word_user_id_word_id_pk" PRIMARY KEY("user_id","word_id")
);
--> statement-breakpoint
CREATE TABLE "word" (
	"id" text PRIMARY KEY NOT NULL,
	"lemma" text NOT NULL,
	"pos" text NOT NULL,
	"level" text NOT NULL,
	"rank" integer NOT NULL,
	"example" text NOT NULL,
	"phonetic" text,
	"audio_url" text,
	"audio_license" text,
	"audio_source_url" text,
	"definition" text,
	"dict_status" text DEFAULT 'pending' NOT NULL,
	"dict_checked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "word_review" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"word_id" text NOT NULL,
	"correct" boolean NOT NULL,
	"direction" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "word_translation" (
	"word_id" text NOT NULL,
	"locale" text NOT NULL,
	"translations" jsonb NOT NULL,
	"example_translation" text NOT NULL,
	"model" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "word_translation_word_id_locale_pk" PRIMARY KEY("word_id","locale")
);
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "english_level" text;--> statement-breakpoint
ALTER TABLE "user_word" ADD CONSTRAINT "user_word_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_word" ADD CONSTRAINT "user_word_word_id_word_id_fk" FOREIGN KEY ("word_id") REFERENCES "public"."word"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "word_review" ADD CONSTRAINT "word_review_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "word_review" ADD CONSTRAINT "word_review_word_id_word_id_fk" FOREIGN KEY ("word_id") REFERENCES "public"."word"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "word_translation" ADD CONSTRAINT "word_translation_word_id_word_id_fk" FOREIGN KEY ("word_id") REFERENCES "public"."word"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "user_word_due_idx" ON "user_word" USING btree ("user_id","due_at");--> statement-breakpoint
CREATE UNIQUE INDEX "word_lemma_pos_uq" ON "word" USING btree ("lemma","pos");--> statement-breakpoint
CREATE INDEX "word_level_rank_idx" ON "word" USING btree ("level","rank");--> statement-breakpoint
CREATE INDEX "word_review_user_time_idx" ON "word_review" USING btree ("user_id","created_at");--> statement-breakpoint
-- Same lockdown as 0001 for the new tables: RLS on, no policies, no grants for Supabase API roles.
ALTER TABLE "word" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "word_translation" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "user_word" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "word_review" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON "word", "word_translation", "user_word", "word_review" FROM %I', r);
    END IF;
  END LOOP;
END $$;
