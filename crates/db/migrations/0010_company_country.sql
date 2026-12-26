-- Where a company comes from (ISO code from the seed list; NULL = not stated), and whether it
-- has a confirmed place in the Netherlands. Only a company with one gets a point on the map.
ALTER TABLE companies ADD COLUMN country TEXT;
ALTER TABLE companies ADD COLUMN in_nl BOOLEAN NOT NULL DEFAULT true;
