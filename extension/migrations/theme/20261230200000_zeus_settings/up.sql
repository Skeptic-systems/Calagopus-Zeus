-- Zeus was one extension until 0.2. What was set there moves along.
INSERT INTO "settings" ("key", "value")
SELECT replace("key", 'dev.skeptic.zeus::', 'dev.skeptic.zeusember::'), "value" FROM "settings"
WHERE starts_with("key", 'dev.skeptic.zeus::appearance::')
ON CONFLICT ("key") DO NOTHING;
