CREATE TABLE "action_preferences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"favorites" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"recent_actions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "action_preferences_user_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "custom_actions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"icon" text DEFAULT 'star' NOT NULL,
	"category" text DEFAULT 'custom' NOT NULL,
	"keywords" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"input_hint" text NOT NULL,
	"input_examples" jsonb,
	"prompt_template" text NOT NULL,
	"system_instructions" text,
	"created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
ALTER TABLE "action_preferences" ADD CONSTRAINT "action_preferences_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_actions" ADD CONSTRAINT "custom_actions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "custom_actions_user_idx" ON "custom_actions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "custom_actions_category_idx" ON "custom_actions" USING btree ("category");