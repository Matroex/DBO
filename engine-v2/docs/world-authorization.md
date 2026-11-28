# World service boundary

Authenticated account IDs are checked against character ownership before trusted start, settle or claim adapters run. Ownership is checked again under the character lock in the transaction. Battle queries remain scoped to the character. HTTP handlers must derive account ID from authenticated session, never request body. Start state, revision, rewards and combat context are supplied by server adapters, not client input. The actual adapters, HTTP wiring and dedicated integration tests remain pending. No public gameplay changes.
