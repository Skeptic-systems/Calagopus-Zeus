-- The names of the extensions changed after 0.3, and until 0.2 Zeus was a single one. What was set
-- under the older names moves along, the newest first.
INSERT INTO "settings" ("key", "value")
SELECT replace("key", 'dev.skeptic.zeushypnos::', 'zeus.skeptic.hypnos::'), "value" FROM "settings"
WHERE starts_with("key", 'dev.skeptic.zeushypnos::hypnos::')
ON CONFLICT ("key") DO NOTHING;
INSERT INTO "settings" ("key", "value")
SELECT replace("key", 'dev.skeptic.zeus::', 'zeus.skeptic.hypnos::'), "value" FROM "settings"
WHERE starts_with("key", 'dev.skeptic.zeus::hypnos::')
ON CONFLICT ("key") DO NOTHING;
-- Hypnos respects which game was picked for an egg, also without the extension for games.
INSERT INTO "settings" ("key", "value")
SELECT 'zeus.skeptic.games::olympia::settings', "value" FROM "settings"
WHERE "key" = 'dev.skeptic.zeusgames::olympia::settings'
ON CONFLICT ("key") DO NOTHING;
INSERT INTO "settings" ("key", "value")
SELECT 'zeus.skeptic.games::olympia::settings', "value" FROM "settings"
WHERE "key" = 'dev.skeptic.zeus::olympia::settings'
ON CONFLICT ("key") DO NOTHING;
