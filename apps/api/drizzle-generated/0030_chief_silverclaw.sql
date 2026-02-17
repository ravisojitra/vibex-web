ALTER TABLE "subscriptions" ADD COLUMN "plan_change_type" text;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "plan_change_initiated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "pending_upgrade_payment_id" text;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "idempotency_key" text;--> statement-breakpoint
CREATE INDEX "transactions_idempotency_key_idx" ON "transactions" USING btree ("idempotency_key");--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_idempotency_key_unique" UNIQUE("idempotency_key");