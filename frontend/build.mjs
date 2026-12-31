import { build, context } from "esbuild";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";

if (existsSync("../.env.local")) process.loadEnvFile("../.env.local");
const api = process.env.PUBLIC_API || "";
const db = process.env.PUBLIC_SUPABASE_URL || (process.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY ? process.env.SUPABASE_URL : "") || "";
const key = process.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";
if (api && !/^https:\/\/[a-z0-9.-]+$|^http:\/\/localhost:\d+$/.test(api))
  throw Error("Check PUBLIC_API");
if (db && !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(db))
  throw Error("Check PUBLIC_SUPABASE_URL");
if (key && !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))
  throw Error("Only a Supabase publishable key is allowed in the browser");
if (Boolean(db) !== Boolean(key))
  throw Error("Configure both public Supabase settings or leave both empty");
mkdirSync("dist", { recursive: true });
writeFileSync("dist/beacon.svg",readFileSync("src/beacon.svg"));
const meta =
  '<meta http-equiv="Content-Security-Policy" content="connect-src ' +
  ["'self'", api, db].filter(Boolean).join(" ") +
  '">';
writeFileSync(
  "dist/index.html",
  readFileSync("index.html", "utf8").replace("<title>", meta + "\n<title>"),
);
const options = {
  loader: { ".svg":"file", ".webp": "file", ".woff2": "file" },
  entryPoints: { app: "src/main.tsx" },
  outdir: "dist",
  format: "esm",
  splitting: true,
  minify: true,
  bundle: true,
  define: { CONFIG: JSON.stringify({ api, db, key }) },
};
if (process.argv.includes("--serve")) {
  const c = await context(options);
  await c.watch();
  await c.serve({ servedir: "dist", host: "127.0.0.1", port: 5173 });
  console.log("Open http://localhost:5173");
} else await build(options);
