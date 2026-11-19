import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
const url = new URL(
  process.env.DATABASE_URL ||
    "postgresql://hotel:hotel_local_password@localhost:5432/hotel",
);
if (!["localhost", "127.0.0.1"].includes(url.hostname))
  throw new Error("Local database requires localhost in DATABASE_URL");
const databaseDir = resolve(".local-db");
const db = new EmbeddedPostgres({
  databaseDir,
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  port: Number(url.port || 5432),
  persistent: true,
  authMethod: "scram-sha-256",
  postgresFlags: ["-h", "127.0.0.1"],
  onLog: () => {},
  onError: () => {},
});
if (!existsSync(resolve(databaseDir, "PG_VERSION"))) await db.initialise();
await db.start();
const client = db.getPgClient();
await client.connect();
const name = url.pathname.slice(1);
if (
  !(await client.query("SELECT 1 FROM pg_database WHERE datname=$1", [name]))
    .rowCount
)
  await db.createDatabase(name);
await client.end();
console.log(
  `Local PostgreSQL ready on 127.0.0.1:${url.port || 5432}. Keep this terminal open. Ctrl+C stops the database; data is preserved.`,
);
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  await db.stop();
  process.exit(0);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
await new Promise(() => {});
