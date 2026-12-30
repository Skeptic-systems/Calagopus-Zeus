-- Zeus was one extension until 0.2. What was set there moves along.
INSERT INTO "settings" ("key", "value")
SELECT replace("key", 'dev.skeptic.zeus::', 'dev.skeptic.zeushypnos::'), "value" FROM "settings"
WHERE starts_with("key", 'dev.skeptic.zeus::hypnos::')
ON CONFLICT ("key") DO NOTHING;
-- Hypnos respects which game was picked for an egg, also without the extension for games.
INSERT INTO "settings" ("key", "value")
SELECT 'dev.skeptic.zeusgames::olympia::settings', "value" FROM "settings"
WHERE "key" = 'dev.skeptic.zeus::olympia::settings'
ON CONFLICT ("key") DO NOTHING;
