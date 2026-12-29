import { build, context } from "esbuild";
import { mkdirSync, copyFileSync, existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");
const {
  PUBLIC_API: api = "",
  PUBLIC_SUPABASE_URL: url = "",
  PUBLIC_SUPABASE_KEY: key = "",
} = process.env;
if (api && !/^https:\/\/[a-z0-9.-]+$|^http:\/\/localhost:\d+$/.test(api))
  throw Error("Check PUBLIC_API");
if (url && !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url))
  throw Error("Check Supabase origin");
if (key && !key.startsWith("sb_publishable_"))
  throw Error("Use a publishable Supabase key only");
mkdirSync("dist", { recursive: true });
copyFileSync("index.html", "dist/index.html");
const options = {
  entryPoints: ["src/main.tsx"],
  bundle: true,
  minify: true,
  outfile: "dist/app.js",
  define: { CONFIG: JSON.stringify({ api, url, key }) },
};
if (process.argv.includes("--serve")) {
  const c = await context(options);
  await c.watch();
  await c.serve({ servedir: "dist", host: "127.0.0.1", port: 5173 });
} else await build(options);
