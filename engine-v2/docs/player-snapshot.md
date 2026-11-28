# PvE player snapshot

Internal read adapter derives base attributes, attack range, defense, vitals and basic combat bonuses from persisted character stats and equipped item definitions pinned to the battle revision. Quality, upgrade and sign resolution use existing domain functions. This is a partial adapter: skill, guild, spirit, quest, GM overrides, plan/chip roll resolution and unlimited upgrade parity are not yet implemented. It is deliberately not wired into public battle start until those gaps are addressed and tested. Caller must hold the character lock for transactional consistency.
