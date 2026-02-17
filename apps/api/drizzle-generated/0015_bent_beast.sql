ALTER TABLE "projects" ADD COLUMN "supabase_access_token" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "supabase_refresh_token" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "supabase_token_expires_at" timestamp;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "supabase_project_id" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "supabase_project_ref" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "supabase_url" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "supabase_anon_key" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "supabase_service_role_key" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "supabase_configured_at" timestamp;