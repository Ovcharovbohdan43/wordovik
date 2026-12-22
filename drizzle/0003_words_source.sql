ALTER TABLE "user_word" ADD COLUMN "origin" text DEFAULT 'level' NOT NULL;--> statement-breakpoint
ALTER TABLE "word" ADD COLUMN "source" text DEFAULT 'cefrj' NOT NULL;