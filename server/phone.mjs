import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { serveApp } from "./static.mjs";
import { InputError } from "./database.mjs";

// The tunnel has a dedicated HTTP listener; the localhost guest API is never its origin.
export function createPhoneLink(handle) {
  let live = null,
    lastError = null;
  function stop() {
    const old = live;
    live = null;
    if (!old) return;
    clearTimeout(old.timeout);
    old.child?.kill();
    old.server.close();
    old.server.closeAllConnections();
  }
  function fail(link, message) {
    if (live === link) {
      lastError = { id: link.owner.id, message };
      stop();
    }
  }
  function status(account) {
    if (live?.owner.id === account.id)
      return { state: live.url ? "ready" : "starting", url: live.url };
    return lastError?.id === account.id
      ? { state: "error", message: lastError.message }
      : { state: "off" };
  }
  async function start(account) {
    if (live) {
      if (live.owner.id === account.id) return status(account);
      throw new InputError(
        "A different account already has a phone link running.",
        409,
      );
    }
    if (!existsSync(resolve("dist/index.html")))
      throw new InputError("Build Dayzero before connecting a phone.");
    lastError = null;
    const server = createServer((req, res) => {
      if (live !== link || !link.url) {
        res.writeHead(503).end();
        return;
      }
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader("Cache-Control", "no-store");
      void handle(req, res, () => serveApp(req, res), link);
    });
    const link = {
      owner: account,
      url: null,
      server,
      child: null,
      timeout: null,
    };
    live = link;
    server.on("error", () => fail(link, "Could not open the phone listener."));
    server.listen(0, "127.0.0.1", () => {
      if (live !== link) return;
      const port = server.address().port;
      const binary =
        ["/opt/homebrew/bin/cloudflared", "/usr/local/bin/cloudflared"].find(
          existsSync,
        ) || "cloudflared";
      const child = spawn(
        binary,
        ["tunnel", "--no-autoupdate", "--url", "http://127.0.0.1:" + port],
        { stdio: ["ignore", "pipe", "pipe"] },
      );
      link.child = child;
      let tail = "",
        address = null,
        registered = false;
      function output(chunk) {
        if (live !== link || link.url) return;
        tail = (tail + String(chunk)).slice(-12000);
        const match = tail.match(
          /https:\/\/[a-z0-9-]+\.trycloudflare\.com(?=[\s|])/i,
        );
        if (match) address = match[0];
        if (/Registered tunnel connection/i.test(tail)) registered = true;
        if (address && registered) {
          link.url = address;
          clearTimeout(link.timeout);
        }
      }
      child.stdout.on("data", output);
      child.stderr.on("data", output);
      child.on("error", () =>
        fail(
          link,
          "Install cloudflared on this Mac with brew install cloudflared, then try again.",
        ),
      );
      child.on("exit", () =>
        fail(
          link,
          "The phone link disconnected. Check the Mac’s network, then create a new link.",
        ),
      );
      link.timeout = setTimeout(
        () =>
          fail(
            link,
            "The tunnel did not connect. Check the Mac’s network and try again.",
          ),
        60000,
      );
    });
    return status(account);
  }
  return {
    status,
    start,
    stopFor(account) {
      if (live?.owner.id === account.id) stop();
      if (lastError?.id === account.id) lastError = null;
      return status(account);
    },
    close: stop,
  };
}
