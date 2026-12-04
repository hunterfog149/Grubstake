CREATE TYPE "public"."agreement_status" AS ENUM('negotiating', 'signed', 'active', 'closed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."alert_type" AS ENUM('limit', 'hold', 'price', 'news', 'issuance_due');--> statement-breakpoint
CREATE TYPE "public"."exchange_code" AS ENUM('ASX', 'TSXV', 'CSE');--> statement-breakpoint
CREATE TYPE "public"."import_row_status" AS ENUM('matched', 'needs_confirm', 'missing_field', 'confirmed', 'imported');--> statement-breakpoint
CREATE TYPE "public"."import_status" AS ENUM('uploaded', 'reviewing', 'imported');--> statement-breakpoint
CREATE TYPE "public"."ledger_entry_type" AS ENUM('imported', 'issued', 'sold', 'correction');--> statement-breakpoint
CREATE TYPE "public"."match_status" AS ENUM('matched', 'mismatch');--> statement-breakpoint
CREATE TYPE "public"."org_type" AS ENUM('contractor', 'junior');--> statement-breakpoint
CREATE TYPE "public"."program_status" AS ENUM('draft', 'open', 'closed');--> statement-breakpoint
CREATE TYPE "public"."recipient_status" AS ENUM('sent', 'viewed', 'declined', 'responded');--> statement-breakpoint
CREATE TYPE "public"."step_status" AS ENUM('pending', 'done');--> statement-breakpoint
CREATE TABLE "agreement_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"agreement_id" uuid NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"actor_org_id" uuid,
	"event" text NOT NULL,
	"detail" jsonb
);
--> statement-breakpoint
CREATE TABLE "agreement_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"agreement_id" uuid NOT NULL,
	"version_no" integer NOT NULL,
	"author_org_id" uuid NOT NULL,
	"metres" integer NOT NULL,
	"budget" numeric(18, 2) NOT NULL,
	"share_pct" numeric(6, 3) NOT NULL,
	"share_cap_amount" numeric(18, 2),
	"vwap_days" integer DEFAULT 5 NOT NULL,
	"discount_pct" numeric(6, 3) DEFAULT '0' NOT NULL,
	"floor_price" numeric(12, 6),
	"issue_within_bdays" integer NOT NULL,
	"hold_months" integer NOT NULL,
	"invoicing_basis" text DEFAULT 'monthly_by_metres' NOT NULL,
	"contractor_approved_at" timestamp with time zone,
	"junior_approved_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "agreements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"program_id" uuid,
	"contractor_org_id" uuid NOT NULL,
	"junior_org_id" uuid NOT NULL,
	"company_id" uuid NOT NULL,
	"title" text NOT NULL,
	"status" "agreement_status" DEFAULT 'negotiating' NOT NULL,
	"current_version_id" uuid,
	"signed_on" date
);
--> statement-breakpoint
CREATE TABLE "alerts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"org_id" uuid NOT NULL,
	"type" "alert_type" NOT NULL,
	"company_id" uuid,
	"payload" jsonb NOT NULL,
	"read_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "approval_steps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"agreement_id" uuid NOT NULL,
	"exchange" "exchange_code" NOT NULL,
	"step_no" integer NOT NULL,
	"title" text NOT NULL,
	"status" "step_status" DEFAULT 'pending' NOT NULL,
	"completed_on" date,
	"expected_by" date,
	"document_id" uuid
);
--> statement-breakpoint
CREATE TABLE "companies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"ticker" text NOT NULL,
	"exchange" "exchange_code" NOT NULL,
	"country" text NOT NULL,
	"region" text NOT NULL,
	"primary_commodity" text NOT NULL,
	"currency" text NOT NULL,
	"shares_outstanding" bigint
);
--> statement-breakpoint
CREATE TABLE "company_financials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"company_id" uuid NOT NULL,
	"period_end" date NOT NULL,
	"cash" numeric(18, 2) NOT NULL,
	"quarterly_spend" numeric(18, 2) NOT NULL,
	"filed_on" date NOT NULL,
	"source_url" text
);
--> statement-breakpoint
CREATE TABLE "criteria" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"org_id" uuid NOT NULL,
	"commodities" text[] NOT NULL,
	"regions" text[] NOT NULL,
	"exchanges" text[] NOT NULL,
	"ticket_min" numeric(18, 2) NOT NULL,
	"ticket_max" numeric(18, 2) NOT NULL,
	"max_share_pct" numeric(6, 3) NOT NULL,
	"min_runway_months" numeric(5, 1) NOT NULL,
	CONSTRAINT "criteria_org_id_unique" UNIQUE("org_id")
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"org_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"filename" text NOT NULL,
	"storage_key" text NOT NULL,
	"uploaded_by" uuid,
	"related_type" text,
	"related_id" uuid
);
--> statement-breakpoint
CREATE TABLE "exposure_limits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"org_id" uuid NOT NULL,
	"per_company_pct" numeric(6, 3),
	"per_commodity_pct" numeric(6, 3),
	"per_country_pct" numeric(6, 3),
	"max_days_to_sell" integer,
	"volume_participation_pct" numeric(6, 3) DEFAULT '10' NOT NULL,
	CONSTRAINT "exposure_limits_org_id_unique" UNIQUE("org_id")
);
--> statement-breakpoint
CREATE TABLE "financings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"company_id" uuid NOT NULL,
	"announced_on" date NOT NULL,
	"amount" numeric(18, 2) NOT NULL,
	"currency" text NOT NULL,
	"price" numeric(12, 6),
	"source_url" text
);
--> statement-breakpoint
CREATE TABLE "fx_rates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"rate_date" date NOT NULL,
	"from_ccy" text NOT NULL,
	"to_ccy" text NOT NULL,
	"rate" numeric(14, 8) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_rows" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"import_id" uuid NOT NULL,
	"row_no" integer NOT NULL,
	"raw" jsonb NOT NULL,
	"company_id" uuid,
	"shares" bigint,
	"cost_amount" numeric(18, 2),
	"acquired_on" date,
	"hold_until" date,
	"match_status" "import_row_status" NOT NULL
);
--> statement-breakpoint
CREATE TABLE "imports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"org_id" uuid NOT NULL,
	"filename" text NOT NULL,
	"uploaded_at" timestamp with time zone NOT NULL,
	"status" "import_status" DEFAULT 'uploaded' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invoices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"agreement_id" uuid NOT NULL,
	"invoice_no" text NOT NULL,
	"period_start" date NOT NULL,
	"period_end" date NOT NULL,
	"metres" integer NOT NULL,
	"total_amount" numeric(18, 2) NOT NULL,
	"approved_on" date,
	"vwap" numeric(12, 6),
	"price_per_share" numeric(12, 6),
	"share_amount" numeric(18, 2),
	"cash_amount" numeric(18, 2),
	"shares_owed" bigint,
	"issue_due_by" date
);
--> statement-breakpoint
CREATE TABLE "issuances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"invoice_id" uuid NOT NULL,
	"shares" bigint NOT NULL,
	"issue_date" date NOT NULL,
	"hold_until" date NOT NULL,
	"registry_document_id" uuid,
	"match_status" "match_status" NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ledger_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"org_id" uuid NOT NULL,
	"company_id" uuid NOT NULL,
	"entry_type" "ledger_entry_type" NOT NULL,
	"entry_date" date NOT NULL,
	"shares" bigint NOT NULL,
	"price" numeric(12, 6),
	"cost_amount" numeric(18, 2),
	"hold_until" date,
	"source_type" text NOT NULL,
	"source_id" uuid,
	"reason" text,
	"corrects_id" uuid
);
--> statement-breakpoint
CREATE TABLE "news_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"company_id" uuid NOT NULL,
	"published_at" timestamp with time zone NOT NULL,
	"kind" text NOT NULL,
	"headline" text NOT NULL,
	"source_url" text
);
--> statement-breakpoint
CREATE TABLE "organizations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"type" "org_type" NOT NULL,
	"name" text NOT NULL,
	"company_id" uuid,
	"reporting_currency" text DEFAULT 'AUD' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "prices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"company_id" uuid NOT NULL,
	"trade_date" date NOT NULL,
	"close" numeric(12, 6) NOT NULL,
	"volume" bigint NOT NULL,
	"vwap" numeric(12, 6)
);
--> statement-breakpoint
CREATE TABLE "program_recipients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"program_id" uuid NOT NULL,
	"contractor_org_id" uuid NOT NULL,
	"matched_at" timestamp with time zone NOT NULL,
	"status" "recipient_status" DEFAULT 'sent' NOT NULL,
	"revealed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "programs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"org_id" uuid NOT NULL,
	"company_id" uuid NOT NULL,
	"project" text NOT NULL,
	"drill_type" text NOT NULL,
	"metres" integer NOT NULL,
	"budget" numeric(18, 2) NOT NULL,
	"share_pct_requested" numeric(6, 3) NOT NULL,
	"earliest_start" date,
	"expected_months" integer,
	"status" "program_status" DEFAULT 'open' NOT NULL,
	"submitted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "sales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"org_id" uuid NOT NULL,
	"company_id" uuid NOT NULL,
	"trade_date" date NOT NULL,
	"shares" bigint NOT NULL,
	"price" numeric(12, 6) NOT NULL,
	"fees" numeric(18, 2) DEFAULT '0' NOT NULL,
	"broker_note_document_id" uuid
);
--> statement-breakpoint
CREATE TABLE "screenings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"program_id" uuid NOT NULL,
	"contractor_org_id" uuid NOT NULL,
	"generated_at" timestamp with time zone NOT NULL,
	"inputs" jsonb NOT NULL,
	"flags" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"org_id" uuid NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "agreement_events" ADD CONSTRAINT "agreement_events_agreement_id_agreements_id_fk" FOREIGN KEY ("agreement_id") REFERENCES "public"."agreements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agreement_events" ADD CONSTRAINT "agreement_events_actor_org_id_organizations_id_fk" FOREIGN KEY ("actor_org_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD CONSTRAINT "agreement_versions_agreement_id_agreements_id_fk" FOREIGN KEY ("agreement_id") REFERENCES "public"."agreements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agreement_versions" ADD CONSTRAINT "agreement_versions_author_org_id_organizations_id_fk" FOREIGN KEY ("author_org_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agreements" ADD CONSTRAINT "agreements_program_id_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agreements" ADD CONSTRAINT "agreements_contractor_org_id_organizations_id_fk" FOREIGN KEY ("contractor_org_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agreements" ADD CONSTRAINT "agreements_junior_org_id_organizations_id_fk" FOREIGN KEY ("junior_org_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agreements" ADD CONSTRAINT "agreements_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agreements" ADD CONSTRAINT "agreements_current_version_id_agreement_versions_id_fk" FOREIGN KEY ("current_version_id") REFERENCES "public"."agreement_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_steps" ADD CONSTRAINT "approval_steps_agreement_id_agreements_id_fk" FOREIGN KEY ("agreement_id") REFERENCES "public"."agreements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_steps" ADD CONSTRAINT "approval_steps_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_financials" ADD CONSTRAINT "company_financials_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "criteria" ADD CONSTRAINT "criteria_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exposure_limits" ADD CONSTRAINT "exposure_limits_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financings" ADD CONSTRAINT "financings_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_rows" ADD CONSTRAINT "import_rows_import_id_imports_id_fk" FOREIGN KEY ("import_id") REFERENCES "public"."imports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_rows" ADD CONSTRAINT "import_rows_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "imports" ADD CONSTRAINT "imports_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_agreement_id_agreements_id_fk" FOREIGN KEY ("agreement_id") REFERENCES "public"."agreements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issuances" ADD CONSTRAINT "issuances_invoice_id_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issuances" ADD CONSTRAINT "issuances_registry_document_id_documents_id_fk" FOREIGN KEY ("registry_document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_corrects_id_ledger_entries_id_fk" FOREIGN KEY ("corrects_id") REFERENCES "public"."ledger_entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "news_items" ADD CONSTRAINT "news_items_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prices" ADD CONSTRAINT "prices_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_recipients" ADD CONSTRAINT "program_recipients_program_id_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_recipients" ADD CONSTRAINT "program_recipients_contractor_org_id_organizations_id_fk" FOREIGN KEY ("contractor_org_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "programs" ADD CONSTRAINT "programs_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "programs" ADD CONSTRAINT "programs_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_broker_note_document_id_documents_id_fk" FOREIGN KEY ("broker_note_document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "screenings" ADD CONSTRAINT "screenings_program_id_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "screenings" ADD CONSTRAINT "screenings_contractor_org_id_organizations_id_fk" FOREIGN KEY ("contractor_org_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "agreement_versions_no" ON "agreement_versions" USING btree ("agreement_id","version_no");--> statement-breakpoint
CREATE UNIQUE INDEX "companies_exchange_ticker" ON "companies" USING btree ("exchange","ticker");--> statement-breakpoint
CREATE UNIQUE INDEX "fx_rates_pair_date" ON "fx_rates" USING btree ("from_ccy","to_ccy","rate_date");--> statement-breakpoint
CREATE UNIQUE INDEX "invoices_agreement_no" ON "invoices" USING btree ("agreement_id","invoice_no");--> statement-breakpoint
CREATE INDEX "ledger_entries_org_company" ON "ledger_entries" USING btree ("org_id","company_id","entry_date");--> statement-breakpoint
CREATE UNIQUE INDEX "prices_company_date" ON "prices" USING btree ("company_id","trade_date");--> statement-breakpoint
CREATE UNIQUE INDEX "program_recipients_unique" ON "program_recipients" USING btree ("program_id","contractor_org_id");