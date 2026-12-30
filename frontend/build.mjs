import { build, context } from "esbuild";
import { mkdirSync, copyFileSync, existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");
if (existsSync("../.env.local")) process.loadEnvFile("../.env.local");
const api = process.env.PUBLIC_API || "";
if (api && !/^https:\/\/[a-z0-9.-]+$|^http:\/\/localhost:\d+$/.test(api))
  throw Error("Check PUBLIC_API");
mkdirSync("dist", { recursive: true });
copyFileSync("index.html", "dist/index.html");
const options = {
  loader: { ".woff2": "file", ".png": "file" },
  entryPoints: ["src/main.tsx"],
  bundle: true,
  minify: true,
  outfile: "dist/app.js",
  define: { CONFIG: JSON.stringify({ api }) },
};
if (process.argv.includes("--serve")) {
  const c = await context(options);
  await c.watch();
  await c.serve({ servedir: "dist", host: "127.0.0.1", port: 5173 });
  console.log("Open http://localhost:5173");
} else await build(options);
