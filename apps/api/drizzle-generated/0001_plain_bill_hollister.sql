ALTER TABLE "user_config" ALTER COLUMN "github_refresh_token" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "user_config" ALTER COLUMN "github_username" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "user_config" ALTER COLUMN "github_token_expires_at" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "user_config" ALTER COLUMN "github_installation_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "user_config" ADD COLUMN "github_access_token" text;