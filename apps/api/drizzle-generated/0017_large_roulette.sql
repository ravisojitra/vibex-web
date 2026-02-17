DROP INDEX "project_db_bindings_provider_idx";--> statement-breakpoint
DROP INDEX "project_db_bindings_supabase_ref_idx";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "neon_project_id";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "neon_connection_uri";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "neon_preview_branch_id";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "neon_development_branch_id";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "drizzle_studio_url";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "drizzle_studio_command_id";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "supabase_access_token";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "supabase_refresh_token";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "supabase_token_expires_at";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "supabase_project_id";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "supabase_project_ref";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "supabase_url";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "supabase_anon_key";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "supabase_service_role_key";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "supabase_configured_at";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "transferred_at";--> statement-breakpoint
ALTER TABLE "project_database_bindings" ADD CONSTRAINT "project_db_unique" UNIQUE("project_id","supabase_connection_id");