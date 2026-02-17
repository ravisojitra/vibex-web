ALTER TABLE "projects" ALTER COLUMN "git_branch" SET DEFAULT 'main';--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "git_owner" SET DEFAULT 'admin';--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "admin_repo_url" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "user_repo_url" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "transferred_at" timestamp;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "last_synced_commit_sha" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "last_synced_at" timestamp;--> statement-breakpoint
ALTER TABLE "user_config" ADD COLUMN "github_app_installation_id" text;--> statement-breakpoint
ALTER TABLE "user_config" ADD COLUMN "github_user_id" text;--> statement-breakpoint
ALTER TABLE "user_config" ADD COLUMN "github_app_connected_at" timestamp;--> statement-breakpoint
ALTER TABLE "user_config" ADD COLUMN "github_user_access_token" text;--> statement-breakpoint
ALTER TABLE "user_config" ADD COLUMN "github_user_refresh_token" text;--> statement-breakpoint
ALTER TABLE "user_config" ADD COLUMN "github_user_token_expires_at" timestamp;