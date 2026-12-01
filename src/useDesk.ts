import { applyAppearance } from "./appearance";
import { useCallback, useEffect, useRef, useState } from "react";
import { beginnerData, legacyData, uid, type Desk, type Action } from "./model";

async function device(action?: unknown, version?: number) {
  return (await import("./deviceDesk.js")).deviceDesk(action, version);
}

async function call(
  path: string,
  body?: unknown,
): Promise<Desk & { initialized: boolean; unchanged?: boolean }> {
  const response = await fetch(
    "/api/" + path,
    body === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  const data = await response.json();
  if (!response.ok)
    throw Object.assign(
      new Error(data.error || "Could not connect to your desk."),
      { status: response.status },
    );
  return data;
}
export function useDesk() {
  const [data, setData] = useState<Desk | null>(null),
    [error, setError] = useState(""),
    [needsLogin, setNeedsLogin] = useState(false),
    [toast, setToast] = useState(""),
    [busy, setBusy] = useState(false);
  const state = useRef<Desk | null>(null),
    channel = useRef<BroadcastChannel | null>(null),
    locked = useRef(false),
    offset = useRef(0);
  const accept = useCallback((value: Desk) => {
    if (state.current && state.current.account?.id !== value.account?.id) {
      location.reload();
      return;
    }
    if (state.current && value.version < state.current.version) return;
    setNeedsLogin(false);
    state.current = value;
    offset.current = value.serverNow - Date.now();
    setData(value);
    setError("");
    document.documentElement.dataset.account = value.account?.id || "guest";
    applyAppearance(value.settings);
    document.documentElement.dataset.theme = value.settings.theme;
    try {
      localStorage.setItem("dayzero_appearance", value.settings.theme);
    } catch {}
  }, []);
  const refresh = useCallback(async () => {
    try {
      const current = state.current;
      const query = current
        ? "?version=" +
          current.version +
          "&account=" +
          encodeURIComponent(current.account?.id ?? "guest")
        : "";
      let next = current?.deviceOnly
        ? await device(undefined, current.version)
        : await call("workspace" + query).catch(e => {
            if (e.status === 401 && e.message === "Sign in or create your Dayzero account.")
              return device();
            throw e;
          });
      if (!current?.deviceOnly && next.deviceOnly && !next.initialized) {
        const unavailable = next.accountsUnavailable;
        next = await device();
        next.accountsUnavailable = unavailable;
      } else if (current?.deviceOnly) {
        next.accountsUnavailable = current.accountsUnavailable;
      }
      if (next.unchanged) {
        setError("");
        return;
      }
      if (!next.initialized)
        next = await call("bootstrap", {
          ...(next.account ? beginnerData() : (legacyData() ?? beginnerData())),
          accountId: next.account?.id ?? null,
        });
      accept(next);
    } catch (e) {
      if ((e as { status?: number }).status === 401) {
        setNeedsLogin(true);
        state.current = null;
        setData(null);
      }
      setError(e instanceof Error ? e.message : "Could not connect.");
    }
  }, [accept]);
  useEffect(() => {
    void refresh();
    const onFocus = () => {
      if (!document.hidden) void refresh();
    };
    const id = setInterval(onFocus, 5000);
    const bus =
      typeof BroadcastChannel === "undefined"
        ? null
        : new BroadcastChannel("dayzero-desk");
    channel.current = bus;
    if (bus) bus.onmessage = onFocus;
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      clearInterval(id);
      bus?.close();
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [refresh]);
  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => setToast(""), 4200);
      return () => clearTimeout(id);
    }
  }, [toast]);
  async function change(action: Action, message?: string) {
    if (locked.current || !state.current) return false;
    locked.current = true;
    setBusy(true);
    const body = {
      ...action,
      accountId: state.current.account?.id ?? null,
      version: state.current.version,
      requestId: uid(),
    };
    try {
      let next;
      try {
        next = state.current?.deviceOnly ? await device(body) : await call("change", body);
      } catch (e) {
        if (!(e instanceof TypeError)) throw e;
        next = state.current?.deviceOnly ? await device(body) : await call("change", body);
      }
      if (state.current?.deviceOnly) next.accountsUnavailable = state.current.accountsUnavailable;
      accept(next);
      channel.current?.postMessage("changed");
      if (message) setToast(message);
      return true;
    } catch (e) {
      await refresh();
      setToast(e instanceof Error ? e.message : "Could not save.");
      return false;
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return {
    data,
    error,
    needsLogin,
    toast,
    busy,
    refresh,
    change,
    setToast,
    offset,
  };
}
