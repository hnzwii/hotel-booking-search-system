import { readFile } from 'node:fs/promises';
import { pool, transaction } from '../lib/server/db';
await transaction(async db => {
 await db.query('SELECT pg_advisory_xact_lock(824099)');
 await db.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz DEFAULT now())');
 const name = '001_schema';
 if (!(await db.query('SELECT 1 FROM schema_migrations WHERE name=$1',[name])).rowCount) {
  await db.query(await readFile(new URL('../db/001_schema.sql',import.meta.url),'utf8'));
  await db.query('INSERT INTO schema_migrations(name) VALUES($1)',[name]);
 }
});
await pool.end();
console.log('Database migrations complete');
