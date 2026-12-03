-- Wydanie może obejmować treść i świat; zapisujemy aktywny świat sprzed i po operacji.
ALTER TABLE content_studio_publication_log ADD COLUMN world_revision_id uuid REFERENCES world_editor_revisions(id);
ALTER TABLE content_studio_publication_log ADD COLUMN previous_world_revision_id uuid REFERENCES world_editor_revisions(id);
