CREATE TYPE "public"."user_role" AS ENUM('admin', 'user');--> statement-breakpoint
CREATE TABLE "integration_connections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"integration_id" text NOT NULL,
	"auth_type" text NOT NULL,
	"encrypted_credentials" jsonb,
	"access_token" text,
	"refresh_token" text,
	"token_expires_at" timestamp with time zone,
	"connected_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "integration_connections_user_integration_unique" UNIQUE("user_id","integration_id")
);
--> statement-breakpoint
CREATE TABLE "project_integration_bindings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"integration_connection_id" uuid NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"env_synced_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "project_integration_bindings_unique" UNIQUE("project_id","integration_connection_id")
);
--> statement-breakpoint
CREATE TABLE "working_memory" (
	"id" text PRIMARY KEY NOT NULL,
	"scope" text NOT NULL,
	"project_id" uuid,
	"user_id" text,
	"content" text NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_config" ADD COLUMN "vercel_access_token" text;--> statement-breakpoint
ALTER TABLE "user_config" ADD COLUMN "vercel_token_added_at" timestamp;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "role" "user_role" DEFAULT 'user' NOT NULL;--> statement-breakpoint
ALTER TABLE "integration_connections" ADD CONSTRAINT "integration_connections_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_integration_bindings" ADD CONSTRAINT "project_integration_bindings_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_integration_bindings" ADD CONSTRAINT "project_integration_bindings_integration_connection_id_integration_connections_id_fk" FOREIGN KEY ("integration_connection_id") REFERENCES "public"."integration_connections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "working_memory" ADD CONSTRAINT "working_memory_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "integration_connections_user_idx" ON "integration_connections" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "integration_connections_integration_idx" ON "integration_connections" USING btree ("integration_id");--> statement-breakpoint
CREATE INDEX "project_integration_bindings_project_idx" ON "project_integration_bindings" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "project_integration_bindings_connection_idx" ON "project_integration_bindings" USING btree ("integration_connection_id");