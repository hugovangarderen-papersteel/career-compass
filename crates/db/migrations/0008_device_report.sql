-- v0.0.8: her app reports its version and the outcome of its quiet update, so a Mac that
-- silently fails to update (App Translocation, unwritable /Applications) is visible to Hugo.
ALTER TABLE devices
    ADD COLUMN app_version     TEXT,
    ADD COLUMN update_status   TEXT CHECK (update_status IN ('none', 'installed', 'error')),
    ADD COLUMN update_error    TEXT,
    ADD COLUMN update_at       TIMESTAMPTZ,
    ADD COLUMN in_applications BOOLEAN;
