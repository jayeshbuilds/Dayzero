import { useRef, useState, type FormEvent } from "react";
import { Check, Upload, UserRound, LogIn } from "lucide-react";
import type { Account, Desk, Change } from "../model";
import { wallpapers } from "../appearance";
import { Themes } from "./ThemeChoices";
import { Modal } from "./common";

async function prepareImage(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 20 * 1024 * 1024
  )
    throw Error("Choose a JPG, PNG or WebP under 20 MB.");
  const source = URL.createObjectURL(file),
    bitmap = new Image();
  bitmap.src = source;
  try {
    await bitmap.decode();
    const scale = Math.min(
        1,
        1800 / Math.max(bitmap.naturalWidth, bitmap.naturalHeight),
      ),
      canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas
      .getContext("2d")!
      .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    let url = canvas.toDataURL("image/webp", 0.8);
    if (!url.startsWith("data:image/webp;"))
      url = canvas.toDataURL("image/jpeg", 0.8);
    if (!/^data:image\/(webp|jpeg);/.test(url) || url.length > 1800000)
      throw Error("Choose a smaller image.");
    return url;
  } finally {
    URL.revokeObjectURL(source);
  }
}
export function Personalize({
  desk,
  change,
  close,
  initialTab = "Themes",
}: {
  desk: Desk;
  change: Change;
  close?: () => void;
  initialTab?: "Themes" | "Wallpapers" | "Custom";
}) {
  const [tab, setTab] = useState<string>(initialTab),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [palette, setPalette] = useState(
    desk.settings.customPalette || {
      name: "My palette",
      background: "#190f24",
      accent: "#eca4cf",
    },
  );
  const file = useRef<HTMLInputElement>(null);
  async function save(values: Record<string, unknown>, dismiss = true) {
    setError("");
    setBusy(true);
    try {
      if (
        await change(
          { type: "settings", settings: values },
          "Appearance saved.",
        )
      ) {
        if (dismiss) close?.();
      } else setError("Could not save. Please retry.");
    } finally {
      setBusy(false);
    }
  }
  const library =
    desk.settings.savedPalettes ??
    (desk.settings.customPalette ? [desk.settings.customPalette] : []);
  const current = desk.settings.wallpaper || "default";
  return (
    <div className="personalize">
      <div className="segment wide">
        {["Themes", "Wallpapers", "Custom"].map((t) => (
          <button
            type="button"
            key={t}
            aria-pressed={t === tab}
            className={t === tab ? "selected" : ""}
            onClick={() => {
              setTab(t);
              setError("");
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <fieldset disabled={busy}>
        {tab === "Themes" ? (
          <>
            <Themes
              current={desk.settings.theme}
              select={(theme) => void save({ theme })}
            />
            <div className="palette-library">
              {library.map((p) => (
                <button
                  key={p.name}
                  className="custom-choice btn subtle"
                  aria-pressed={
                    desk.settings.theme === "custom" &&
                    desk.settings.customPalette?.name === p.name
                  }
                  onClick={() =>
                    void save({ theme: "custom", customPalette: p })
                  }
                >
                  <i style={{ background: p.accent }} />
                  {p.name}
                </button>
              ))}
              <button
                className="btn subtle custom-choice"
                onClick={() => {
                  setPalette({
                    name: "",
                    background: "#190f24",
                    accent: "#eca4cf",
                  });
                  setTab("Custom");
                }}
              >
                Create a theme
              </button>
            </div>
          </>
        ) : tab === "Wallpapers" ? (
          <>
            <button
              className="btn subtle upload-wall"
              onClick={() => file.current?.click()}
            >
              <Upload size={15} />
              Upload wallpaper
            </button>
            <div className="wall-choices">
              {[
                ["default", "Theme artwork"],
                ...wallpapers,
                ...(desk.settings.uploadedArt
                  ? [["upload", "My wallpaper"]]
                  : []),
              ].map(([id, title]) => (
                <button
                  key={id}
                  className="wall-choice"
                  aria-pressed={current === id}
                  onClick={() => void save({ wallpaper: id })}
                >
                  <img
                    alt=""
                    loading="lazy"
                    src={
                      id === "upload"
                        ? desk.settings.uploadedArt
                        : id === "default"
                          ? "/night-valley.jpg"
                          : "/wallpapers/" + id + ".webp"
                    }
                  />
                  <span>
                    {title}
                    {current === id && <Check size={15} />}
                  </span>
                </button>
              ))}
            </div>
            <input
              hidden
              type="file"
              ref={file}
              accept="image/png,image/jpeg,image/webp"
              onChange={async (e) => {
                const image = e.target.files?.[0];
                e.target.value = "";
                if (!image) return;
                setBusy(true);
                try {
                  const uploadedArt = await prepareImage(image);
                  await save({ wallpaper: "upload", uploadedArt });
                } catch (e) {
                  setError(
                    e instanceof Error ? e.message : "Could not open image.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            />
          </>
        ) : (
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              if (palette.name.trim())
                void save({
                  theme: "custom",
                  customPalette: { ...palette, name: palette.name.trim() },
                  savedPalettes: [
                    ...library.filter((p) => p.name !== palette.name.trim()),
                    { ...palette, name: palette.name.trim() },
                  ],
                });
            }}
          >
            <label>
              Theme name
              <input
                required
                maxLength={40}
                value={palette.name}
                onChange={(e) =>
                  setPalette({ ...palette, name: e.target.value })
                }
              />
            </label>
            <div className="fields">
              <label>
                Background
                <input
                  type="color"
                  value={palette.background}
                  onChange={(e) =>
                    setPalette({ ...palette, background: e.target.value })
                  }
                />
              </label>
              <label>
                Accent
                <input
                  type="color"
                  value={palette.accent}
                  onChange={(e) =>
                    setPalette({ ...palette, accent: e.target.value })
                  }
                />
              </label>
            </div>
            <div
              className="palette-sample"
              style={{ background: palette.background }}
            >
              <i style={{ background: palette.accent }} />
              <i style={{ background: palette.accent }} />
              <i style={{ background: palette.accent }} />
            </div>
            <div className="form-foot">
              <button className="btn primary">Save my theme</button>
            </div>
          </form>
        )}
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
export function AccountControl({
  account,
  loginOnly = false,
}: {
  account: Account | null;
  loginOnly?: boolean;
}) {
  const [open, setOpen] = useState(false),
    [register, setRegister] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const f = new FormData(e.currentTarget);
    try {
      const response = await fetch(
        "/api/" + (account ? "logout" : register ? "register" : "login"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(Object.fromEntries(f)),
        },
      );
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Try again.");
      const bus = new BroadcastChannel("dayzero-desk");
      bus.postMessage("changed");
      bus.close();
      location.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to connect.");
      setBusy(false);
    }
  }
  return (
    <>
      <button
        className="account-control"
        onClick={() => {
          setOpen(true);
          setError("");
        }}
      >
        {account ? <UserRound size={16} /> : <LogIn size={16} />}
        <span>{account?.email || "Sign in"}</span>
      </button>
      {open && (
        <Modal
          title={
            account
              ? "Your account"
              : register
                ? "Create an account"
                : "Sign in"
          }
          close={() => setOpen(false)}
        >
          <form className="form" onSubmit={submit}>
            {account ? (
              <p>{account.email}</p>
            ) : (
              <>
                <p className="muted">
                  {loginOnly
                    ? "Use the email and password of the account that created this phone link."
                    : "Use your email and password to open your personal workspace."}
                </p>
                <label>
                  Email
                  <input
                    type="email"
                    autoComplete="username"
                    name="email"
                    autoFocus
                    required
                    maxLength={254}
                  />
                </label>
                <label>
                  Password
                  <input
                    key={register ? "new" : "current"}
                    type="password"
                    name="password"
                    required
                    minLength={register ? 10 : 1}
                    autoComplete={
                      register ? "new-password" : "current-password"
                    }
                    placeholder={
                      register ? "At least 10 characters" : undefined
                    }
                  />
                </label>
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <div className="form-foot">
              {!account && !loginOnly && (
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => {
                    setRegister(!register);
                    setError("");
                  }}
                >
                  {register ? "Already registered? Sign in" : "Create account"}
                </button>
              )}
              <button disabled={busy} className="btn primary">
                {account
                  ? "Sign out"
                  : register
                    ? "Create my account"
                    : "Sign in"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
