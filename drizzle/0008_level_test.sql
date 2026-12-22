CREATE TABLE "level_test" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"items" jsonb NOT NULL,
	"answered" integer DEFAULT 0 NOT NULL,
	"level" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "level_test" ADD CONSTRAINT "level_test_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "level_test_user_idx" ON "level_test" USING btree ("user_id","created_at");--> statement-breakpoint
ALTER TABLE "level_test" ENABLE ROW LEVEL SECURITY;
