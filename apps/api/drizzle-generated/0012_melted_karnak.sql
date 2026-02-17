ALTER TABLE "projects" ALTER COLUMN "boilerplate" SET DEFAULT 'web-ui-only';--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "neon_preview_branch_id" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "neon_development_branch_id" text;