ALTER TABLE "project_database_bindings" ADD COLUMN "is_cloud_database" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "project_database_bindings" DROP COLUMN "connection_url";