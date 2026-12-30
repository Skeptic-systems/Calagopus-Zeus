-- The names of the extensions changed after 0.3, and until 0.2 Zeus was a single one. What was set
-- under the older names moves along, the newest first.
INSERT INTO "settings" ("key", "value")
SELECT replace("key", 'dev.skeptic.zeusgames::', 'zeus.skeptic.games::'), "value" FROM "settings"
WHERE starts_with("key", 'dev.skeptic.zeusgames::olympia::')
ON CONFLICT ("key") DO NOTHING;
INSERT INTO "settings" ("key", "value")
SELECT replace("key", 'dev.skeptic.zeus::', 'zeus.skeptic.games::'), "value" FROM "settings"
WHERE starts_with("key", 'dev.skeptic.zeus::olympia::')
ON CONFLICT ("key") DO NOTHING;
