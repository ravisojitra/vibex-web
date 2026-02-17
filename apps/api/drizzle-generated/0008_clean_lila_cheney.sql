ALTER TABLE "design_systems" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "user_design_systems" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "design_systems" CASCADE;--> statement-breakpoint
DROP TABLE "user_design_systems" CASCADE;--> statement-breakpoint
ALTER TABLE "projects" DROP CONSTRAINT "projects_design_system_id_design_systems_id_fk";
--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "design_system_id";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "prd";