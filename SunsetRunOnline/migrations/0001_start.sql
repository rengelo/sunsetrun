-- One row per itch.io user. "id" is random and public, "itch_id" never leaves the service.
CREATE TABLE players (
  id TEXT PRIMARY KEY,
  itch_id INTEGER NOT NULL UNIQUE,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL UNIQUE,
  career TEXT,                         -- the active career
  device TEXT,                         -- the only session allowed to save
  admin INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0,
  window INTEGER NOT NULL DEFAULT 0,   -- save limit: current minute and count
  uses INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL
) WITHOUT ROWID;

-- Only hashes of sign-in keys are stored.
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  created INTEGER NOT NULL,
  expires INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX session_player ON sessions(player);

-- A finished itch.io sign-in, waiting for the game to collect it.
CREATE TABLE claims (
  id TEXT PRIMARY KEY,
  player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0,
  expires INTEGER NOT NULL
) WITHOUT ROWID;

-- "log" outlives "save", so an old copy can never rewind a career.
CREATE TABLE careers (
  id TEXT PRIMARY KEY,
  player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  rev INTEGER NOT NULL,
  save TEXT,
  log TEXT NOT NULL,
  proven TEXT NOT NULL DEFAULT '[]',   -- log positions the referee confirmed
  race TEXT,                           -- the ranked race in progress: day, seed, start time and cars
  surplus INTEGER NOT NULL DEFAULT 0,  -- garage value the winnings cannot explain
  races INTEGER NOT NULL,
  wins INTEGER NOT NULL,
  titles INTEGER NOT NULL,
  money INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  aside INTEGER                        -- when the player chose another career
) WITHOUT ROWID;
CREATE INDEX career_player ON careers(player);

-- Best title run per player.
CREATE TABLE titles (
  player TEXT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  career TEXT NOT NULL,
  days INTEGER NOT NULL,
  hp INTEGER NOT NULL,
  cs INTEGER NOT NULL,                 -- Cliff Road final, hundredths of a second
  races INTEGER NOT NULL,
  car INTEGER NOT NULL,
  at INTEGER NOT NULL,
  surplus INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;
CREATE INDEX title_rank ON titles(hidden, days, hp, cs, at);

-- Best time per player, course and course version.
CREATE TABLE times (
  player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  track INTEGER NOT NULL,
  version INTEGER NOT NULL,
  cs INTEGER NOT NULL,
  hp INTEGER NOT NULL,
  car INTEGER NOT NULL,
  at INTEGER NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (player, track, version)
) WITHOUT ROWID;
CREATE INDEX time_rank ON times(hidden, track, version, cs, at);

CREATE TABLE settings (name TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;
