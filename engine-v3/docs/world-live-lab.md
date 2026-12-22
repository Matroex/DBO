# Local world API laboratory

Use Node 22+ and a disposable local PostgreSQL database named dboidle_world_lab. Create it separately with PostgreSQL administration tools. Never point this laboratory at the live game database.

From engine-v3, install dependencies and build with npm install and npm run build. Set DBO_WORLD_LAB_DATABASE_URL to the connection URL for the dedicated database. Apply migrations with DATABASE_URL set to that same disposable URL (node tools/migrate.mjs). Set DBO_WORLD_LAB_CONFIRM=disposable and run node tools/world-lab-server.mjs.

The server binds only 127.0.0.1:3001 by default. Open /world-live-lab. Register a disposable account through the existing auth API and create a character through the character API before logging into the panel. New characters spawn in Laguna. Encounters remain denied until trusted test setup grants the appropriate location. Movement and portals deliberately fail closed while real map adapters are incomplete. The HTTP integration test provides its own disposable encounter fixture. No production data or legacy UI should be used.

This launcher checks the database name and a list of required migrations (in the script, up to 062); it does not automatically migrate or seed a database. The operator is responsible for ensuring the database is disposable.
