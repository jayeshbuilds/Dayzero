import initSql from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";
import { plannerDatabase } from "../server/planner.mjs";
import { beginnerData, legacyData } from "./model";

const engine = initSql({ locateFile: () => wasmUrl });
function openStore() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("dayzero-device", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("planner");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
}

function adapter(db) {
  function query(sql, args, single) {
    const stmt = db.prepare(sql);
    try {
      stmt.bind(args);
      if (single) return stmt.step() ? stmt.getAsObject() : undefined;
      const rows = [];
      while (stmt.step()) rows.push(stmt.getAsObject());
      return rows;
    } finally {
      stmt.free();
    }
  }
  return {
    exec: sql => db.run(sql),
    prepare: sql => ({
      get: (...args) => query(sql, args, true),
      all: (...args) => query(sql, args, false),
      run: (...args) => db.run(sql, args),
    }),
    close: () => db.close(),
  };
}

export async function deviceDesk(action, knownVersion) {
  const SQL = await engine;
  const storage = await openStore();
  try {
    return await new Promise((resolve, reject) => {
      // One IndexedDB transaction serializes simultaneous edits from all tabs.
      const tx = storage.transaction("planner", "readwrite");
      const store = tx.objectStore("planner");
      let result, failure;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(failure || tx.error || new Error("Could not save to this browser."));
      const read = store.get("desk");
      read.onsuccess = () => {
        let db;
        try {
          const saved = read.result;
          if (!saved && action) throw new Error("Browser storage changed. Reopen the planner and try again.");
          db = new SQL.Database(saved?.bytes);
          const planner = plannerDatabase(adapter(db));
          const snapshot = !saved ? planner.bootstrap(legacyData() ?? beginnerData())
            : action ? planner.mutate(action) : planner.snapshot(String(saved.version));
          if (!snapshot.unchanged && snapshot.version !== saved?.version)
            store.put({ version: snapshot.version, bytes: db.export() }, "desk");
          result = snapshot.unchanged && knownVersion !== saved.version
            ? planner.snapshot() : snapshot;
          result = { ...result, account: null, hosted: true, deviceOnly: true };
        } catch (error) {
          failure = error;
          tx.abort();
        } finally {
          db?.close();
        }
      };
    });
  } finally {
    storage.close();
  }
}
