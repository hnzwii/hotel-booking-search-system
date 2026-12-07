import EmbeddedPostgres from "embedded-postgres";
import { mkdtemp, rm, cp, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { spawn, type ChildProcess } from "node:child_process";
async function port() {
  const s = createServer();
  await new Promise<void>((r) => s.listen(0, "127.0.0.1", r));
  const p = (s.address() as { port: number }).port;
  await new Promise<void>((r) => s.close(() => r()));
  return p;
}
const directory = await mkdtemp(join(tmpdir(), "bis-hotel-test-"));
const dbPort = await port(),
  appPort = await port();
const db = new EmbeddedPostgres({
  databaseDir: join(directory, "db"),
  user: "hotel",
  password: "TestHotel2026!",
  port: dbPort,
  persistent: false,
  authMethod: "scram-sha-256",
  initdbFlags: ["--locale=C", "--encoding=UTF8"],
  postgresFlags: ["-h", "127.0.0.1"],
  onLog: () => {},
  onError: () => {},
});
const origin = `http://127.0.0.1:${appPort}`;
const env = {
  ...process.env,
  DATABASE_URL: `postgresql://hotel:TestHotel2026!@127.0.0.1:${dbPort}/hotel`,
  DEMO_PASSWORD: "TestHotel2026!",
  DEMO_PAYMENT_CONFIRMATION: "true",
  APP_ORIGIN: origin,
  TEST_BASE_URL: origin,
  SMTP_HOST: "127.0.0.1",
  SMTP_PORT: String(await port()),
  SMTP_REQUIRE_TLS: "false",
  SMTP_USER: "",
  MAIL_FROM: "accounts@hotel.test",
  COOKIE_SECURE: "false",
  HOTEL_TIMEZONE: "Asia/Almaty",
};
async function run(args: string[]) {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(process.execPath, args, { env, stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`Command failed (${code}): ${args.join(" ")}`)),
    );
  });
}
let server: ChildProcess | undefined,
  started = false;
try {
  await db.initialise();
  await db.start();
  started = true;
  await db.createDatabase("hotel");
  await run(["--import", "tsx", "scripts/migrate.ts"]);
  await run(["--import", "tsx", "scripts/migrate.ts"]);
  await run(["--import", "tsx", "scripts/seed.ts"]);
  await run(["--import", "tsx", "scripts/seed.ts"]);
  // Test the exact standalone bundle used by Docker, including static assets.
  await mkdir(".next/standalone/.next", { recursive: true });
  await cp(".next/static", ".next/standalone/.next/static", {
    recursive: true,
  });
  await cp("public", ".next/standalone/public", { recursive: true });
  server = spawn(process.execPath, [".next/standalone/server.js"], {
    env: { ...env, PORT: String(appPort), HOSTNAME: "127.0.0.1" },
    stdio: "inherit",
  });
  let healthy = false;
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`${origin}/api/health`)).ok) {
        healthy = true;
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  if (!healthy) throw new Error("Test app failed to start");
  await run(["--import", "tsx", "--test", "tests/integration.test.ts", "tests/translations.test.ts"]);
} finally {
  if (server && server.exitCode === null) {
    server.kill("SIGTERM");
    await new Promise<void>((r) => {
      server!.once("exit", () => r());
      setTimeout(r, 5000).unref();
    });
  }
  if (started) await db.stop();
  await rm(directory, { recursive: true, force: true });
}
