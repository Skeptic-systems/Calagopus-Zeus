-- The names of the extensions changed after 0.3, and until 0.2 Zeus was a single one. What was set
-- under the older names moves along, the newest first.
INSERT INTO "settings" ("key", "value")
SELECT replace("key", 'dev.skeptic.zeusai::', 'zeus.skeptic.aichat::'), "value" FROM "settings"
WHERE starts_with("key", 'dev.skeptic.zeusai::ai::')
ON CONFLICT ("key") DO NOTHING;
INSERT INTO "settings" ("key", "value")
SELECT replace("key", 'dev.skeptic.zeus::', 'zeus.skeptic.aichat::'), "value" FROM "settings"
WHERE starts_with("key", 'dev.skeptic.zeus::ai::')
ON CONFLICT ("key") DO NOTHING;
