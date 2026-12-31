CREATE TABLE IF NOT EXISTS "zeus_hypnos_servers" (
	"server_uuid" uuid PRIMARY KEY REFERENCES "servers"("uuid") ON DELETE CASCADE,
	"exempt" boolean DEFAULT false NOT NULL,
	"seen" text DEFAULT 'unclear' NOT NULL,
	"players" integer,
	"packets" bigint DEFAULT 0 NOT NULL,
	"disk_bytes" bigint DEFAULT 0 NOT NULL,
	"idle_seconds" bigint DEFAULT 0 NOT NULL,
	"checked" timestamp with time zone DEFAULT now() NOT NULL,
	"last_player" timestamp with time zone,
	"stopped" timestamp with time zone,
	"suspended" timestamp with time zone,
	"limits" jsonb
);
