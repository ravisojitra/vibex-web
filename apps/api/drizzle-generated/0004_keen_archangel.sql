ALTER TABLE "Message_v2" DROP CONSTRAINT "Message_v2_project_id_projects_id_fk";
--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "neon_project_id" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "neon_connection_uri" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "drizzle_studio_url" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "drizzle_studio_command_id" text;--> statement-breakpoint
ALTER TABLE "Message_v2" ADD CONSTRAINT "Message_v2_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "git_owner";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "admin_repo_url";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "user_repo_url";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "pushed_to_user_github";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "last_synced_commit_sha";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "last_synced_at";