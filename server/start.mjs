import { serveApp } from "./static.mjs";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { extname, resolve, sep } from "node:path";
import { createApi } from "./api.mjs";
const root = fileURLToPath(new URL("../dist/", import.meta.url));
if (!existsSync(resolve(root, "index.html"))) {
  console.error("Build the frontend with npm run build first.");
  process.exit(1);
}
const api = createApi();
const server = createServer((req, res) =>
  api.handle(req, res, () => serveApp(req, res)),
);
process.once("SIGTERM", () => {
  api.close();
  process.exit(0);
});
process.once("SIGINT", () => {
  api.close();
  process.exit(0);
});
server.on("close", api.close);
server.listen(Number(process.env.PORT || 4173), "127.0.0.1", () => {
  const url = "http://127.0.0.1:" + server.address().port;
  console.log("Dayzero is ready at " + url);
  if (process.argv.includes("--open") && process.platform === "darwin")
    spawn("open", [url]);
});
