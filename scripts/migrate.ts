import { readFile, readdir } from "node:fs/promises";
import { pool, transaction } from "../lib/server/db";
await transaction(async (db) => {
  await db.query("SELECT pg_advisory_xact_lock(824099)");
  await db.query(
    "CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz DEFAULT now())",
  );
  for (const name of (await readdir(new URL("../db/", import.meta.url)))
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    if (
      !(await db.query("SELECT 1 FROM schema_migrations WHERE name=$1", [name]))
        .rowCount
    ) {
      await db.query(
        await readFile(new URL(`../db/${name}`, import.meta.url), "utf8"),
      );
      await db.query("INSERT INTO schema_migrations(name) VALUES($1)", [name]);
    }
  }
});
await pool.end();
console.log("Database migrations complete");
