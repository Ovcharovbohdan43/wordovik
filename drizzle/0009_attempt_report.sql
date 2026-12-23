CREATE TABLE "attempt_report" (
	"attempt_id" text PRIMARY KEY NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attempt_report" ADD CONSTRAINT "attempt_report_attempt_id_attempt_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."attempt"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attempt_report_status_idx" ON "attempt_report" USING btree ("status");--> statement-breakpoint
ALTER TABLE "attempt_report" ENABLE ROW LEVEL SECURITY;