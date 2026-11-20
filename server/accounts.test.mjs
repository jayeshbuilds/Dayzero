import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { openAccounts } from "./accounts.mjs";

test("email sign-in survives restart, rotates sessions and revokes logout", async () => {
  const dir = mkdtempSync(join(tmpdir(), "dayzero-auth-")),
    file = join(dir, "desk");
  let accounts = openAccounts(file),
    cookie = "";
  const response = {
    setHeader(_, v) {
      cookie = v.split(";")[0];
    },
  };
  const request = () => ({
    headers: { cookie },
    socket: { remoteAddress: "local" },
  });
  const credentials = {
    email: "Someone@Example.test",
    password: "personal study desk",
  };
  try {
    await accounts.action("register", request(), response, credentials);
    const first = request(),
      user = accounts.current(first);
    assert.equal(user.email, "someone@example.test");
    assert.equal(accounts.current({ headers: {} }), null);
    accounts.close();
    accounts = openAccounts(file);
    assert.equal(accounts.current(first).id, user.id);
    await assert.rejects(
      accounts.action("login", request(), response, {
        ...credentials,
        password: "wrong",
      }),
      /incorrect/,
    );
    await accounts.action("login", request(), response, credentials);
    assert.equal(accounts.current(first), null);
    const second = request();
    assert.equal(accounts.current(second).id, user.id);
    await accounts.action("logout", second, response, {});
    assert.equal(accounts.current(second), null);
  } finally {
    accounts.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
