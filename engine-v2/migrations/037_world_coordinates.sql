-- Existing map/zone records remain unpositioned until a trusted spawn or import.
ALTER TABLE character_world_location
 ADD COLUMN position_x double precision,
 ADD COLUMN position_y double precision,
 ADD COLUMN position_at timestamptz,
 ADD CONSTRAINT world_position_complete CHECK (
 (position_x IS NULL AND position_y IS NULL AND position_at IS NULL)
 OR (position_x IS NOT NULL AND position_y IS NOT NULL AND position_at IS NOT NULL
 AND position_x >= 0 AND position_x < 'Infinity'::double precision
 AND position_y >= 0 AND position_y < 'Infinity'::double precision));
