ALTER TABLE "Message_v2" ADD COLUMN "git_commit_sha" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "git_owner" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "pushed_to_user_github" boolean DEFAULT false;