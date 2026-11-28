DROP INDEX "email_log_recipient_idx";--> statement-breakpoint
CREATE INDEX "enquiries_email_idx" ON "enquiries" USING btree (lower("email"),"created_at" DESC NULLS LAST);