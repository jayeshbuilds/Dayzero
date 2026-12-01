import { createPhoneLink } from "./phone.mjs";
import { openAccounts } from "./accounts.mjs";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { openPlanner, InputError } from "./database.mjs";

function databaseFile() {
  if (process.env.RENDER !== "true")
    return process.env.DAYZERO_DB || resolve("data/dayzero.sqlite");
  const file = resolve(process.env.DAYZERO_DB || "/var/data/dayzero.sqlite");
  const mounts = readFileSync("/proc/self/mountinfo", "utf8").trim().split("\n");
  const persistent = mounts.some((line) => {
    const mount = line.split(" ")[4].replace(/\\([0-7]{3})/g, (_, octal) =>
      String.fromCharCode(parseInt(octal, 8)),
    );
    return mount !== "/" && file.startsWith(mount + "/");
  });
  if (!persistent)
    return null;
  return file;
}

export function createApi(file = databaseFile()) {
  const hosted=process.env.DAYZERO_PUBLIC==="1" || process.env.RENDER==="true";
  if (file === null) {
    console.warn("Account storage is unavailable. Serving browser-saved planners.");
    return {
      close() {},
      handle(req, res, next) {
        const path = req.url?.split("?")[0];
        if (!path?.startsWith("/api/")) return next();
        const device = req.method === "GET" && path === "/api/workspace";
        res.writeHead(device ? 200 : 503, {
          "Content-Type": "application/json", "Cache-Control": "no-store",
        });
        res.end(JSON.stringify(device ? { deviceOnly: true, accountsUnavailable: true }
          : { error: "Account storage is unavailable. Your browser planner is still available." }));
      },
    };
  }
  mkdirSync(dirname(file), { recursive: true });
  const guest = openPlanner(file),
    accounts = openAccounts(file);
  function withPlanner(account, fn) {
    if (!account) return fn(guest);
    const planner = openPlanner(file + "." + account.id + ".sqlite");
    try {
      return fn(planner);
    } finally {
      planner.close();
    }
  }
  const phone = createPhoneLink(handle);
  async function handle(req, res, next, remote = null) {
    const path = req.url?.split("?")[0];
    if (!path?.startsWith("/api/")) return next();
    function send(status, data) {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(JSON.stringify(data));
    }
    try {
      const hostname = new URL("http://" + req.headers.host).hostname;
      if (!hosted && !remote && !["127.0.0.1", "localhost", "[::1]"].includes(hostname))
        throw new InputError("Open Dayzero on localhost.", 403);
      if (
        req.headers.origin &&
        (remote
          ? req.headers.origin !== remote.url
          : new URL(req.headers.origin).host !== req.headers.host)
      )
        throw new InputError("Invalid request origin.", 403);
      const account = accounts.current(req,
        req.method === "GET" && path === "/api/workspace" ? res : undefined,
        hosted || !!remote,
      );
      if(hosted){
        if(path.startsWith("/api/phone"))throw new InputError("Use this website on both devices.",404);
        if (!remote && !account && req.method === "GET" && path === "/api/workspace")
          return send(200, { deviceOnly: true });
        if(!account&&!["/api/login","/api/register"].includes(path))throw new InputError("Sign in or create your Dayzero account.",401);
      }
      if (remote) {
        if (path.startsWith("/api/phone") || path === "/api/register")
          throw new InputError("Manage phone links on your Mac.", 403);
        if (
          path !== "/api/login" &&
          (!account || account.id !== remote.owner.id)
        )
          throw new InputError("Sign in to the linked Mac account.", 401);
      }
      if (req.method === "GET" && path === "/api/phone") {
        if (!account) throw new InputError("Sign in first.", 401);
        return send(200, phone.status(account));
      }
      if (req.method === "GET" && path === "/api/workspace") {
        const query = new URL(req.url, "http://localhost").searchParams;
        const version =
          query.get("account") === (account?.id ?? "guest")
            ? query.get("version")
            : null;
        const snapshot = withPlanner(account, (p) => p.snapshot(version));
        return send(200, { ...snapshot, account, hosted, remote: !!remote });
      }
      if (
        req.method !== "POST" ||
        ![
          "/api/bootstrap",
          "/api/change",
          "/api/login",
          "/api/register",
          "/api/phone/start",
          "/api/phone/stop",
          "/api/logout",
        ].includes(path)
      )
        return send(404, { error: "Unknown endpoint." });
      if (!req.headers["content-type"]?.startsWith("application/json"))
        return send(415, { error: "JSON is required." });
      let size = 0;
      const chunks = [];
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 8 * 1024 * 1024)
          throw new InputError("This import exceeds 8 MB.", 413);
        chunks.push(chunk);
      }
      let body;
      try {
        body = JSON.parse(Buffer.concat(chunks).toString());
      } catch {
        throw new InputError("Invalid JSON.");
      }
      if (path.startsWith("/api/phone/")) {
        if (!account || account.id !== body.accountId)
          throw new InputError("Sign in on your Mac to connect a phone.", 403);
        return send(
          200,
          path.endsWith("/start")
            ? await phone.start(account)
            : phone.stopFor(account),
        );
      }
      if (
        remote &&
        path === "/api/login" &&
        String(body.email ?? "")
          .trim()
          .toLowerCase() !== remote.owner.email
      )
        throw new InputError("Email or password is incorrect.", 401);
      if (!remote && path === "/api/logout" && account) phone.stopFor(account);
      if (["/api/login", "/api/register", "/api/logout"].includes(path)) {
        await accounts.action(path.slice(5), req, res, body, hosted || !!remote);
        return send(200, { ok: true });
      }
      if ((body.accountId ?? null) !== (account?.id ?? null))
        throw new InputError("Your account changed. Refresh your desk.", 409);
      send(200, {
        ...withPlanner(account, (p) =>
          path === "/api/bootstrap" ? p.bootstrap(body) : p.mutate(body),
        ),
        account,
        hosted, remote: !!remote,
      });
    } catch (error) {
      if (!error.status) console.error(error);
      send(error.status || 500, {
        error: error.status
          ? error.message
          : "Dayzero could not save this change.",
      });
    }
  }
  let closed = false;
  return {
    handle,
    close() {
      if (closed) return;
      closed = true;
      phone.close();
      guest.close();
      accounts.close();
    },
  };
}
