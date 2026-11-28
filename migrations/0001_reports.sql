CREATE TABLE reports (
 id TEXT PRIMARY KEY,
 created_at TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 data TEXT NOT NULL,
 moderated_at TEXT
);
CREATE INDEX reports_status_created ON reports(status, created_at DESC);
CREATE TABLE intake_limits (
 bucket TEXT PRIMARY KEY,
 count INTEGER NOT NULL,
 expires_at INTEGER NOT NULL
);
CREATE INDEX intake_limits_expiry ON intake_limits(expires_at);
