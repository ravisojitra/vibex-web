CREATE TABLE "project_database_bindings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"provider" text DEFAULT 'supabase' NOT NULL,
	"supabase_project_id" text,
	"supabase_project_ref" text,
	"supabase_connection_id" uuid,
	"connection_url" text,
	"supabase_url" text,
	"publishable_key" text,
	"is_primary" boolean DEFAULT true NOT NULL,
	"connected_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"disconnected_at" timestamp with time zone,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "supabase_connections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text NOT NULL,
	"refresh_token" text,
	"token_expires_at" timestamp with time zone,
	"supabase_user_id" text,
	"connected_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
ALTER TABLE "project_database_bindings" ADD CONSTRAINT "project_database_bindings_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_database_bindings" ADD CONSTRAINT "project_database_bindings_supabase_connection_id_supabase_connections_id_fk" FOREIGN KEY ("supabase_connection_id") REFERENCES "public"."supabase_connections"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supabase_connections" ADD CONSTRAINT "supabase_connections_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "project_db_bindings_project_idx" ON "project_database_bindings" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "project_db_bindings_provider_idx" ON "project_database_bindings" USING btree ("provider");--> statement-breakpoint
CREATE INDEX "project_db_bindings_supabase_ref_idx" ON "project_database_bindings" USING btree ("supabase_project_ref");--> statement-breakpoint
CREATE INDEX "project_db_bindings_primary_idx" ON "project_database_bindings" USING btree ("is_primary");--> statement-breakpoint
CREATE INDEX "supabase_connections_user_idx" ON "supabase_connections" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "supabase_connections_revoked_idx" ON "supabase_connections" USING btree ("revoked_at");