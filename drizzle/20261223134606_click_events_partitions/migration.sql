-- Partitioned click_events table: DDL is owned HERE (never by drizzle-kit
-- generate — the table is excluded from drizzle.config.ts). Column layout
-- must stay in lockstep with db/schema-click-events.ts (ORM typing only).
-- PostgreSQL requires the partition key (occurred_at) inside the primary key.
CREATE TABLE "click_events" (
	id bigint GENERATED ALWAYS AS IDENTITY,
	link_id uuid NOT NULL REFERENCES "links"(id),
	occurred_at timestamptz NOT NULL DEFAULT now(),
	visitor_hash text,
	is_bot boolean NOT NULL DEFAULT false,
	referrer text,
	PRIMARY KEY (id, occurred_at)
) PARTITION BY RANGE (occurred_at);
--> statement-breakpoint
CREATE INDEX "click_events_link_id_occurred_at_idx" ON "click_events" ("link_id", "occurred_at");
--> statement-breakpoint
-- First monthly partition (2026-12). Partition lifecycle (future months,
-- drops, retention) is owned by the Phase 3 runbook — no default partition
-- here on purpose: an unbounded default would defeat range pruning.
CREATE TABLE "click_events_2026_12" PARTITION OF "click_events" FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');
