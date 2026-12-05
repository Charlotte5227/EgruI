-- Keep each game entity in its own row. The operations site keeps its existing
-- array-based API shape, while writes now touch only the records that changed.
CREATE TABLE IF NOT EXISTS world_records (
  collection TEXT NOT NULL,
  id TEXT NOT NULL,
  data TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (collection, id)
);
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS world_records_collection_idx
  ON world_records (collection, updated_at);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS world_meta (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
--> statement-breakpoint

INSERT OR IGNORE INTO world_meta (id, revision, updated_at)
VALUES (1, 0, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
--> statement-breakpoint

UPDATE world_meta SET revision = COALESCE((
  SELECT json_extract(data, '$._revision') FROM app_state WHERE id = 1
), revision) WHERE id = 1;
--> statement-breakpoint

-- A duplicate insert into this seeded table deliberately fails. The API uses
-- it immediately after conditional writes so D1.batch rolls the whole batch
-- back when a record version no longer matches.
CREATE TABLE IF NOT EXISTS write_assertion_guard (
  id INTEGER PRIMARY KEY CHECK (id = 1)
);
--> statement-breakpoint

INSERT OR IGNORE INTO write_assertion_guard (id) VALUES (1);
--> statement-breakpoint

-- Migrate the current single-document state once. Records retain their existing
-- IDs and fields; the old app_state row remains as a recoverable migration source.
INSERT OR IGNORE INTO world_records (collection, id, data, version, updated_at)
SELECT 'explorers', json_extract(value, '$.id'), value, 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM app_state, json_each(app_state.data, '$.explorers')
WHERE app_state.id = 1 AND json_extract(value, '$.id') IS NOT NULL;
--> statement-breakpoint

INSERT OR IGNORE INTO world_records (collection, id, data, version, updated_at)
SELECT 'rooms', json_extract(value, '$.id'), value, 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM app_state, json_each(app_state.data, '$.rooms')
WHERE app_state.id = 1 AND json_extract(value, '$.id') IS NOT NULL;
--> statement-breakpoint

INSERT OR IGNORE INTO world_records (collection, id, data, version, updated_at)
SELECT 'items', json_extract(value, '$.id'), value, 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM app_state, json_each(app_state.data, '$.items')
WHERE app_state.id = 1 AND json_extract(value, '$.id') IS NOT NULL;
--> statement-breakpoint

INSERT OR IGNORE INTO world_records (collection, id, data, version, updated_at)
SELECT 'savings', json_extract(value, '$.id'), value, 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM app_state, json_each(app_state.data, '$.savings')
WHERE app_state.id = 1 AND json_extract(value, '$.id') IS NOT NULL;
--> statement-breakpoint

INSERT OR IGNORE INTO world_records (collection, id, data, version, updated_at)
SELECT 'keepers', json_extract(value, '$.id'), value, 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM app_state, json_each(app_state.data, '$.keepers')
WHERE app_state.id = 1 AND json_extract(value, '$.id') IS NOT NULL;
--> statement-breakpoint

INSERT OR IGNORE INTO world_records (collection, id, data, version, updated_at)
SELECT 'events', json_extract(value, '$.id'), value, 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM app_state, json_each(app_state.data, '$.events')
WHERE app_state.id = 1 AND json_extract(value, '$.id') IS NOT NULL;
--> statement-breakpoint

INSERT OR IGNORE INTO world_records (collection, id, data, version, updated_at)
SELECT 'audit', json_extract(value, '$.id'), value, 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM app_state, json_each(app_state.data, '$.audit')
WHERE app_state.id = 1 AND json_extract(value, '$.id') IS NOT NULL;
--> statement-breakpoint

INSERT OR IGNORE INTO world_records (collection, id, data, version, updated_at)
SELECT 'botReceipts', json_extract(value, '$.actionId'), json_set(value, '$.id', json_extract(value, '$.actionId')), 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM app_state, json_each(app_state.data, '$.botReceipts')
WHERE app_state.id = 1 AND json_extract(value, '$.actionId') IS NOT NULL;
--> statement-breakpoint

INSERT OR IGNORE INTO world_records (collection, id, data, version, updated_at)
SELECT 'botHandoffs', json_extract(value, '$.id'), value, 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM app_state, json_each(app_state.data, '$.botHandoffs')
WHERE app_state.id = 1 AND json_extract(value, '$.id') IS NOT NULL;
--> statement-breakpoint

INSERT OR IGNORE INTO world_records (collection, id, data, version, updated_at)
SELECT 'aiRulings', json_extract(value, '$.id'), value, 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM app_state, json_each(app_state.data, '$.aiRulings')
WHERE app_state.id = 1 AND json_extract(value, '$.id') IS NOT NULL;
--> statement-breakpoint

INSERT OR IGNORE INTO world_records (collection, id, data, version, updated_at)
SELECT 'operatorSettings', json_extract(value, '$.id'), value, 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM app_state, json_each(app_state.data, '$.operatorSettings')
WHERE app_state.id = 1 AND json_extract(value, '$.id') IS NOT NULL;
--> statement-breakpoint

INSERT OR IGNORE INTO world_records (collection, id, data, version, updated_at)
SELECT 'itemProposals', json_extract(value, '$.id'), value, 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM app_state, json_each(app_state.data, '$.itemProposals')
WHERE app_state.id = 1 AND json_extract(value, '$.id') IS NOT NULL;
--> statement-breakpoint
