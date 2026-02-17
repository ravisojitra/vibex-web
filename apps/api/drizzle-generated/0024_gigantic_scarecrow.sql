ALTER TABLE "integration_connections" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "integrations" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "project_integration_bindings" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "integration_connections" CASCADE;--> statement-breakpoint
DROP TABLE "integrations" CASCADE;--> statement-breakpoint
DROP TABLE "project_integration_bindings" CASCADE;--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "project_type" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "project_type" SET DEFAULT 'web'::text;--> statement-breakpoint
DROP TYPE "public"."project_type";--> statement-breakpoint
CREATE TYPE "public"."project_type" AS ENUM('web', 'mobile');--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "project_type" SET DEFAULT 'web'::"public"."project_type";--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "project_type" SET DATA TYPE "public"."project_type" USING "project_type"::"public"."project_type";--> statement-breakpoint
ALTER TABLE "Message_v2" ALTER COLUMN "usage" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "user_config" DROP COLUMN "github_access_token";--> statement-breakpoint
ALTER TABLE "user_config" DROP COLUMN "github_refresh_token";--> statement-breakpoint
ALTER TABLE "user_config" DROP COLUMN "github_token_expires_at";--> statement-breakpoint
ALTER TABLE "user_config" DROP COLUMN "github_installation_id";