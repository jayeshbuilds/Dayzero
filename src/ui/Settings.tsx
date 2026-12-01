import { PhoneSync } from "./PhoneSync";
import { Personalize } from "./Personalize";
import { useRef, useState } from "react";
import {
  Sun,
  Trees,
  Waves,
  Flower2,
  Stars,
  Eclipse,
  Rose,
  Zap,
  Cherry,
  MoonStar,
  Check,
  Target,
  Database,
  Download,
  Upload,
  Palette,
} from "lucide-react";
import { legacyData, type Desk, type Change, type Theme } from "../model";
import { PageTitle, Modal } from "./common";
export function SettingsPage({ desk, change }: { desk: Desk; change: Change }) {
  const picker = useRef<HTMLInputElement>(null),
    [message, setMessage] = useState(""),
    [pending, setPending] = useState<Record<string, unknown> | null>(null);
  const [legacy] = useState(() => {
    try {
      return legacyData();
    } catch {
      return null;
    }
  });
  function backup() {
    const { version, serverNow, account, remote, ...rest } = desk;
    const payload = {
      ...rest,
      backupFormat: "dayzero-2",
      sessions: desk.sessions.filter((s) => s.endedAt !== null),
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download =
      "dayzero-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  return (
    <>
      <PageTitle eyebrow="Preferences" title="Workspace settings" />
      {desk.deviceOnly ? <section className="panel"><h2>Browser storage</h2><p>This planner stays in this browser. Export a backup below before clearing site data or moving to another device.</p></section> : desk.hosted?<section className="panel"><h2>Device sync</h2><p>Open this website on your phone or laptop and sign in with the same account.</p></section>:<PhoneSync desk={desk} />}
      <section className="panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">
              <Palette size={14} />
              Appearance
            </div>
            <h2>Workspace theme</h2>
          </div>
        </div>
        <Personalize desk={desk} change={change} />
      </section>
      <section className="panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">
              <Target size={14} />
              Study target
            </div>
            <h2>Daily goal</h2>
          </div>
        </div>
        <form
          className="goal-form"
          onSubmit={async (e) => {
            e.preventDefault();
            await change(
              {
                type: "settings",
                settings: {
                  dailyGoal: Number(new FormData(e.currentTarget).get("goal")),
                },
              },
              "Daily goal saved.",
            );
          }}
        >
          <label>
            Minutes per day
            <input
              type="number"
              min={1}
              max={1440}
              required
              key={desk.settings.dailyGoal}
              defaultValue={desk.settings.dailyGoal}
              name="goal"
            />
          </label>
          <button className="btn primary">Save goal</button>
        </form>
      </section>
      <section className="panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">
              <Database size={14} />
              Local SQLite database
            </div>
            <h2>Workspace data</h2>
          </div>
        </div>
        <p className="muted">
          Export your planner and finished sessions, or bring in a Dayzero
          backup. Imports merge items by ID and apply the saved preferences.
        </p>
        <div className="controls wrap">
          <button className="btn subtle" onClick={backup}>
            <Download size={16} />
            Export backup
          </button>
          {legacy && (
            <button className="btn subtle" onClick={() => setPending(legacy)}>
              <Database size={16} />
              Import old browser data
            </button>
          )}
          <button
            className="btn subtle"
            onClick={() => picker.current?.click()}
          >
            <Upload size={16} />
            Import backup
          </button>
        </div>
        <input
          ref={picker}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              const parsed = JSON.parse(await f.text());
              if (
                !parsed ||
                ![
                  "tasks",
                  "habits",
                  "stickyNotes",
                  "projects",
                  "cloudModules",
                  "dsaProblems",
                  "dsaTopics",
                  "calendarEvents",
                ].some((k) => Array.isArray(parsed[k]))
              )
                throw new Error();
              setPending(parsed);
              setMessage("");
            } catch {
              setMessage("Choose a valid Dayzero JSON backup.");
            }
          }}
        />
        {message && <p role="status">{message}</p>}
      </section>
      {pending && (
        <Modal title="Merge this backup?" close={() => setPending(null)}>
          <p>
            Matching planner items will use the backup copy. New items and
            finished sessions will be added to this desk.
          </p>
          <div className="form-foot">
            <button className="btn subtle" onClick={() => setPending(null)}>
              Cancel
            </button>
            <button
              className="btn primary"
              onClick={async () => {
                if (
                  !(await change(
                    { type: "import", data: pending },
                    "Backup imported.",
                  ))
                )
                  setMessage(
                    "The import failed. Check the backup and try again.",
                  );
                setPending(null);
              }}
            >
              Merge backup
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
