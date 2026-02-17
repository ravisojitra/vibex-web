ALTER TABLE "project_integrations" ALTER COLUMN "access_token" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "project_integrations" ADD COLUMN "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
CREATE INDEX "project_integrations_status_idx" ON "project_integrations" USING btree ("status");--> statement-breakpoint
ALTER TABLE "project_integrations" DROP COLUMN "external_account_id";--> statement-breakpoint
ALTER TABLE "project_integrations" DROP COLUMN "external_account_name";--> statement-breakpoint
ALTER TABLE "project_integrations" DROP COLUMN "mcp_session_token";--> statement-breakpoint
ALTER TABLE "project_integrations" DROP COLUMN "mcp_session_expires_at";