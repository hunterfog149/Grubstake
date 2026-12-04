-- Positions are a view over the append-only ledger (spec: Data model).
-- Cost basis and hold dates need lot-level FIFO, which lives in src/lib/calc/positions.ts;
-- this view gives the share totals the app and reports can join to.
CREATE VIEW "position_shares" AS
SELECT "org_id", "company_id", SUM("shares")::bigint AS "shares", MAX("entry_date") AS "last_entry_date"
FROM "ledger_entries"
GROUP BY "org_id", "company_id"
HAVING SUM("shares") <> 0;
--> statement-breakpoint
-- The ledger is append-only: corrections are new rows with corrects_id and a reason.
CREATE FUNCTION "ledger_entries_no_change"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'ledger_entries is append-only; insert a correction instead';
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER "ledger_entries_append_only"
BEFORE UPDATE OR DELETE ON "ledger_entries"
FOR EACH ROW EXECUTE FUNCTION "ledger_entries_no_change"();
