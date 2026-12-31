-- A career whose garage is worth more than its winnings explain keeps its
-- scores in "held" until a moderator approves them.
ALTER TABLE careers ADD COLUMN won TEXT NOT NULL DEFAULT '{}';       -- value of each car won in a bet, by log position
ALTER TABLE careers ADD COLUMN held TEXT;                            -- scores waiting for a moderator, or rejected
ALTER TABLE careers ADD COLUMN cleared INTEGER NOT NULL DEFAULT 0;   -- surplus a moderator accepted, -1 when rejected
CREATE INDEX career_held ON careers(cleared, updated) WHERE held IS NOT NULL;
