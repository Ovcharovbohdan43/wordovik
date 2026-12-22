CREATE TABLE "reference_read" (
	"user_id" text NOT NULL,
	"page_id" text NOT NULL,
	"day" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reference_read_user_id_page_id_day_pk" PRIMARY KEY("user_id","page_id","day")
);
--> statement-breakpoint
ALTER TABLE "reference_read" ADD CONSTRAINT "reference_read_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "reference_read_user_day_idx" ON "reference_read" USING btree ("user_id","day");--> statement-breakpoint
ALTER TABLE "reference_read" ENABLE ROW LEVEL SECURITY;
