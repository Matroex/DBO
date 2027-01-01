-- [L47] Historia operacji GM na postaci filtruje po target_id i sortuje po dacie; bez indeksu każde kliknięcie czytało i sortowało cały dziennik administracji.
CREATE INDEX admin_audit_target_idx ON admin_audit(target_id,created_at DESC,id DESC);
