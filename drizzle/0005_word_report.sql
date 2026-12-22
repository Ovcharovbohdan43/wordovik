CREATE TABLE "word_report" (
	"id" text PRIMARY KEY NOT NULL,
	"word_id" text NOT NULL,
	"user_id" text NOT NULL,
	"locale" text NOT NULL,
	"reason" text NOT NULL,
	"comment" text,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "word_report" ADD CONSTRAINT "word_report_word_id_word_id_fk" FOREIGN KEY ("word_id") REFERENCES "public"."word"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "word_report" ADD CONSTRAINT "word_report_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "word_report_user_word_locale_uq" ON "word_report" USING btree ("user_id","word_id","locale");--> statement-breakpoint
CREATE INDEX "word_report_status_idx" ON "word_report" USING btree ("status");--> statement-breakpoint
ALTER TABLE "word_report" ENABLE ROW LEVEL SECURITY;
