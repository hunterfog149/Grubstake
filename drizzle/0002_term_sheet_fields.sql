CREATE TYPE "public"."fx_basis" AS ENUM('anchor_date', 'fixed');--> statement-breakpoint
CREATE TYPE "public"."hold_type" AS ENUM('statutory', 'voluntary_escrow', 'none');--> statement-breakpoint
CREATE TYPE "public"."issue_failure" AS ENUM('pay_cash', 'defer', 'terminate');--> statement-breakpoint
CREATE TYPE "public"."milestone_status" AS ENUM('pending', 'met', 'waived');--> statement-breakpoint
CREATE TYPE "public"."pricing_anchor" AS ENUM('invoice_date', 'approval_date');--> statement-breakpoint
CREATE TYPE "public"."pricing_basis" AS ENUM('vwap', 'close', 'fixed');--> statement-breakpoint
CREATE TABLE "milestone_progress" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"agreement_id" uuid NOT NULL,
	"seq" integer NOT NULL,
	"status" "milestone_status" DEFAULT 'pending' NOT NULL,
	"met_on" date,
	"document_id" uuid
);
--> statement-breakpoint
CREATE TABLE "milestones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"agreement_version_id" uuid NOT NULL,
	"seq" integer NOT NULL,
	"title" text NOT NULL,
	"due_by" date,
	"metres_target" integer
);
--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD COLUMN "pricing_basis" "pricing_basis" DEFAULT 'vwap' NOT NULL;--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD COLUMN "pricing_anchor" "pricing_anchor" DEFAULT 'approval_date' NOT NULL;--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD COLUMN "fixed_price" numeric(12, 6);--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD COLUMN "invoice_currency" text DEFAULT 'AUD' NOT NULL;--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD COLUMN "fx_basis" "fx_basis" DEFAULT 'anchor_date' NOT NULL;--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD COLUMN "fx_fixed_rate" numeric(14, 8);--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD COLUMN "cash_only_items" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD COLUMN "cash_payment_days" integer DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD COLUMN "late_interest_pct" numeric(6, 3);--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD COLUMN "share_cap_shares" bigint;--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD COLUMN "share_cap_pct_issued" numeric(6, 3);--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD COLUMN "approval_within_bdays" integer;--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD COLUMN "deemed_approval" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD COLUMN "hold_type" "hold_type" DEFAULT 'voluntary_escrow' NOT NULL;--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD COLUMN "share_recipient" text;--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD COLUMN "requires_shareholder_approval" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD COLUMN "requires_exchange_acceptance" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD COLUMN "issue_failure" "issue_failure" DEFAULT 'pay_cash' NOT NULL;--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD COLUMN "issue_failure_cash_bdays" integer;--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD COLUMN "start_date" date;--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD COLUMN "expected_months" integer;--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD COLUMN "min_metres" integer;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "terms_version_id" uuid;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "share_eligible_amount" numeric(18, 2);--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "fx_rate" numeric(14, 8);--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "deemed_approved" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "milestone_progress" ADD CONSTRAINT "milestone_progress_agreement_id_agreements_id_fk" FOREIGN KEY ("agreement_id") REFERENCES "public"."agreements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "milestone_progress" ADD CONSTRAINT "milestone_progress_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_agreement_version_id_agreement_versions_id_fk" FOREIGN KEY ("agreement_version_id") REFERENCES "public"."agreement_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "milestone_progress_agreement_seq" ON "milestone_progress" USING btree ("agreement_id","seq");--> statement-breakpoint
CREATE UNIQUE INDEX "milestones_version_seq" ON "milestones" USING btree ("agreement_version_id","seq");--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_terms_version_id_agreement_versions_id_fk" FOREIGN KEY ("terms_version_id") REFERENCES "public"."agreement_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Backfill. New columns default to today's behaviour; these set the few that depend on existing data.
-- Existing invoices and issuances keep their frozen prices, shares and hold dates.
UPDATE "agreement_versions" v SET "requires_exchange_acceptance" = true
  FROM "agreements" a JOIN "companies" c ON c."id" = a."company_id"
  WHERE v."agreement_id" = a."id" AND c."exchange" = 'TSXV';--> statement-breakpoint
UPDATE "agreement_versions" SET "hold_type" = 'none' WHERE "hold_months" = 0;--> statement-breakpoint
UPDATE "invoices" i SET "terms_version_id" = a."current_version_id"
  FROM "agreements" a WHERE i."agreement_id" = a."id" AND i."terms_version_id" IS NULL;
