import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { InputError } from "./database.mjs";
const derive = promisify(scrypt);
const digest = (s) => createHash("sha256").update(s).digest("hex");
const lifetime = 30 * 86400;
export function openAccounts(file) {
  const db = new DatabaseSync(file + ".accounts.sqlite");
  db.exec(
    "PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,salt TEXT NOT NULL,hash TEXT NOT NULL); CREATE TABLE IF NOT EXISTS logins(token TEXT PRIMARY KEY,user TEXT NOT NULL,expires INTEGER NOT NULL)",
  );
  const cookie = "dz_session_" + digest(file).slice(0, 12);
  const token = (req) =>
    (req.headers.cookie || "")
      .split(";")
      .map((x) => x.trim())
      .find((x) => x.startsWith(cookie + "="))
      ?.slice(cookie.length + 1) || "";
  const cookieValue = (s, ttl) =>
    cookie + "=" + s + "; HttpOnly; SameSite=Strict; Path=/api; Max-Age=" + ttl;
  const attempts = new Map();
  function current(req, res, secure = false) {
    const secret = token(req);
    if (!secret) return null;
    const now = Date.now();
    const row = db
        .prepare(
          "SELECT id,email,expires FROM accounts JOIN logins ON user=id WHERE token=? AND expires>?",
        )
        .get(digest(secret), now);
    if (!row) return null;
    // Refresh at most once a day while the desk is in use.
    if (res && row.expires <= now + (lifetime - 86400) * 1000) {
      db.prepare("UPDATE logins SET expires=? WHERE token=?").run(
        now + lifetime * 1000, digest(secret),
      );
      res.setHeader("Set-Cookie", cookieValue(secret, lifetime) + (secure ? "; Secure" : ""));
    }
    return { id: row.id, email: row.email };
  }
  async function action(path, req, res, body, secure = false) {
    if (path === "logout") {
      db.prepare("DELETE FROM logins WHERE token=?").run(digest(token(req)));
      res.setHeader(
        "Set-Cookie",
        cookieValue("", 0) + (secure ? "; Secure" : ""),
      );
      return;
    }
    const email = String(body.email || "")
        .trim()
        .toLowerCase(),
      password = body.password;
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254 ||
      typeof password !== "string" ||
      !password ||
      Buffer.byteLength(password) > 512
    )
      throw new InputError("Enter a valid email and password.");
    const now = Date.now(),
      key = req.socket.remoteAddress || "local",
      recent = (attempts.get(key) || []).filter((t) => now - t < 60000);
    if (recent.length >= 15)
      throw new InputError("Too many attempts. Try again in a minute.", 429);
    attempts.set(key, [...recent, now]);
    let row = db.prepare("SELECT * FROM accounts WHERE email=?").get(email);
    if (path === "register") {
      if (password.length < 10)
        throw new InputError("Use at least 10 characters for your password.");
      const salt = randomBytes(16).toString("hex"),
        hash = (await derive(password, salt, 64)).toString("hex");
      const id = randomUUID();
      if (
        !db
          .prepare("INSERT OR IGNORE INTO accounts VALUES(?,?,?,?)")
          .run(id, email, salt, hash).changes
      )
        throw new InputError("An account with that email already exists.", 409);
      row = { id };
    } else {
      const hash = await derive(
        password,
        row?.salt || "dayzero-dummy-salt",
        64,
      );
      if (!row || !timingSafeEqual(hash, Buffer.from(row.hash, "hex")))
        throw new InputError("Email or password is incorrect.", 401);
    }
    const secret = randomBytes(32).toString("hex");
    db.prepare("DELETE FROM logins WHERE expires<=? OR token=?").run(
      now,
      digest(token(req)),
    );
    db.prepare("INSERT INTO logins VALUES(?,?,?)").run(
      digest(secret),
      row.id,
      now + lifetime * 1000,
    );
    res.setHeader(
      "Set-Cookie",
      cookieValue(secret, lifetime) + (secure ? "; Secure" : ""),
    );
  }
  return { current, action, close: () => db.close() };
}
