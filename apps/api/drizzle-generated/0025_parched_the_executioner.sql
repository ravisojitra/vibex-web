CREATE TYPE "public"."connection_status" AS ENUM('active', 'revoked', 'expired');--> statement-breakpoint
CREATE TABLE "project_connections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"integration_id" text NOT NULL,
	"project_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"encrypted_credentials" text NOT NULL,
	"encryption_key_id" text NOT NULL,
	"encryption_iv" text NOT NULL,
	"status" "connection_status" DEFAULT 'active' NOT NULL,
	"last_validated_at" timestamp with time zone,
	"is_valid" boolean,
	"created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_integrations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"integration_id" text NOT NULL,
	"project_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"token_expires_at" timestamp with time zone,
	"external_account_id" text,
	"external_account_name" text,
	"mcp_session_token" text,
	"mcp_session_expires_at" timestamp with time zone,
	"status" "connection_status" DEFAULT 'active' NOT NULL,
	"connected_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "project_integrations_user_integration_unique" UNIQUE("user_id","integration_id")
);
--> statement-breakpoint
ALTER TABLE "project_connections" ADD CONSTRAINT "project_connections_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_integrations" ADD CONSTRAINT "project_integrations_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "project_connections_user_idx" ON "project_connections" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "project_connections_integration_idx" ON "project_connections" USING btree ("integration_id");--> statement-breakpoint
CREATE INDEX "project_connections_status_idx" ON "project_connections" USING btree ("status");--> statement-breakpoint
CREATE INDEX "project_integrations_user_idx" ON "project_integrations" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "project_integrations_integration_idx" ON "project_integrations" USING btree ("integration_id");