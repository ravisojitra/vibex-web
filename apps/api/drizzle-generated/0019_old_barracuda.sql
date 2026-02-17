ALTER TABLE "supabase_connections" RENAME COLUMN "supabase_user_id" TO "organization_id";--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "transferred_at" timestamp;--> statement-breakpoint
ALTER TABLE "supabase_connections" ADD COLUMN "organization_name" text;--> statement-breakpoint
ALTER TABLE "supabase_connections" ADD CONSTRAINT "supabase_connections_user_org_unique" UNIQUE("user_id","organization_id");