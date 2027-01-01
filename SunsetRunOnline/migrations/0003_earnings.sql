-- The most race winnings of a single career, per player. Only confirmed wins count.
CREATE TABLE earnings (
  player TEXT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  career TEXT NOT NULL,
  money INTEGER NOT NULL,
  races INTEGER NOT NULL,
  titles INTEGER NOT NULL,
  at INTEGER NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0,
  owed INTEGER GENERATED ALWAYS AS (-money) VIRTUAL  -- boards rank from low to high
) WITHOUT ROWID;
CREATE INDEX earnings_rank ON earnings(hidden, owed, at);
