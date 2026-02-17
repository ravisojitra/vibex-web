ALTER TABLE "project_database_bindings" DROP CONSTRAINT "project_db_unique";--> statement-breakpoint
CREATE INDEX "project_db_bindings_connection_idx" ON "project_database_bindings" USING btree ("supabase_connection_id");--> statement-breakpoint
CREATE INDEX "project_db_bindings_disconnected_idx" ON "project_database_bindings" USING btree ("disconnected_at");--> statement-breakpoint
ALTER TABLE "project_database_bindings" ADD CONSTRAINT "project_connection_unique" UNIQUE("project_id","supabase_connection_id");--> statement-breakpoint
-- Create partial unique index to ensure only one active binding per project
-- This allows multiple historical (disconnected) bindings but only one active binding
CREATE UNIQUE INDEX "project_db_bindings_active_project_unique"
ON "project_database_bindings" ("project_id")
WHERE "disconnected_at" IS NULL;