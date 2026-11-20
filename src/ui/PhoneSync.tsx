import { useEffect, useState } from "react";
import { Smartphone, Copy, Link2 } from "lucide-react";
import type { Desk } from "../model";
import { AccountControl } from "./Personalize";
type Status = {
  state: "off" | "starting" | "ready" | "error";
  url?: string;
  message?: string;
};
export function PhoneSync({ desk }: { desk: Desk }) {
  const [status, setStatus] = useState<Status>({ state: "off" }),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const id = desk.account?.id;
  useEffect(() => {
    if (!id || desk.remote) return;
    let active = true;
    async function read() {
      try {
        const r = await fetch("/api/phone", { cache: "no-store" }),
          data = await r.json();
        if (active && r.ok) setStatus(data);
      } catch {}
    }
    void read();
    const interval = setInterval(read, 2000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [id, desk.remote]);
  async function action(type: "start" | "stop") {
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/phone/" + type, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accountId: id }),
        }),
        data = await r.json();
      if (!r.ok) throw Error(data.error);
      setStatus(data);
    } catch (e) {
      setMessage(
        e instanceof Error ? e.message : "Could not change the phone link.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel sync-panel">
      <div className="panel-heading">
        <h2>
          <Smartphone size={22} />
          Phone sync
        </h2>
      </div>
      {desk.remote ? (
        <p>
          Connected to your Mac as {desk.account?.email}. Your devices share
          this workspace while the Mac is awake and Dayzero is running.
        </p>
      ) : !id ? (
        <>
          <p className="muted">
            Sign in on this Mac to connect your phone to the same workspace.
          </p>
          <AccountControl account={null} />
        </>
      ) : (
        <>
          <p className="muted">
            Create a temporary HTTPS link through Cloudflare. Open it on your
            phone and sign in as <b>{desk.account?.email}</b>. Keep this Mac
            awake with Dayzero running.
          </p>
          {status.state === "ready" && status.url && (
            <div className="phone-url">
              <input
                readOnly
                title="A newly created address may take a moment to open."
                aria-label="Phone link"
                value={status.url}
                onFocus={(e) => e.currentTarget.select()}
              />
              <button
                className="btn subtle"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(status.url!);
                    setMessage("Link copied.");
                  } catch {
                    setMessage("Select the link above to copy it.");
                  }
                }}
              >
                <Copy size={15} />
                Copy
              </button>
            </div>
          )}
          {status.state === "starting" && (
            <p role="status">Connecting to Cloudflare…</p>
          )}
          {status.state === "ready" || status.state === "starting" ? (
            <button
              className="btn subtle"
              disabled={busy}
              onClick={() => void action("stop")}
            >
              Stop phone link
            </button>
          ) : (
            <button
              className="btn primary"
              disabled={busy}
              onClick={() => void action("start")}
            >
              <Link2 size={16} />
              Connect phone
            </button>
          )}
          {status.message && <p role="alert">{status.message}</p>}
          {message && <p role="status">{message}</p>}
        </>
      )}
    </section>
  );
}
