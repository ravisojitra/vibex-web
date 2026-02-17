ALTER TYPE "public"."transaction_type" ADD VALUE 'usage';--> statement-breakpoint
ALTER TYPE "public"."transaction_type" ADD VALUE 'bonus';--> statement-breakpoint
ALTER TYPE "public"."transaction_type" ADD VALUE 'adjustment';--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "pending_plan_id" uuid;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "tokens_changed" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "balance_before" integer;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "balance_after" integer;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_pending_plan_id_plans_id_fk" FOREIGN KEY ("pending_plan_id") REFERENCES "public"."plans"("id") ON DELETE set null ON UPDATE no action;