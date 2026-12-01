import { Exams } from "./ui/Exams";
import { useEffect, useRef, useState } from "react";
import {
  BrowserRouter,
  Link,
  NavLink,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  LayoutDashboard,
  CalendarDays,
  Timer,
  ChartNoAxesColumnIncreasing,
  Layers3,
  NotebookPen,
  Leaf,
  Settings2,
  PanelLeft,
  ChevronRight,
  Plus,
  Palette,
  Menu,
  X,
  BookOpen,
  Flag,
  CalendarCheck2,
  Target,
  Check,
  House,
  Sun,
  CloudSun,
  AlarmClock,
  Clock3,
  Database,
} from "lucide-react";
import {
  type Desk,
  type Change,
  type StudyTask,
  dayKey,
  dateCaption,
  fmtDate,
  inRange,
  duration,
  totalTime,
  checked,
  taskMinutes,
  labelFor,
} from "./model";
import { useDesk } from "./useDesk";
import { PageTitle, Modal, Empty } from "./ui/common";
import { TaskEditor, TaskRows, Planner, dayTasks } from "./ui/Planner";
import { FocusCard, Glance, Rhythm, FocusRoom, Insights } from "./ui/Focus";
import { Notebook, Habits, Learning } from "./ui/Library";
import { LocalClock, StudyCalendar } from "./ui/StudyCalendar";
import { DeskNotes } from "./ui/DeskNotes";
import { Personalize, AccountControl } from "./ui/Personalize";
import { SettingsPage } from "./ui/Settings";

const workspace = [
  { path: "/", label: "Overview", icon: LayoutDashboard },
  { path: "/planner", label: "Study planner", icon: CalendarDays },
  { path: "/focus", label: "Focus room", icon: Timer },
  { path: "/insights", label: "Insights", icon: ChartNoAxesColumnIncreasing },
];
const library = [
  { path: "/learning", label: "Learning tracks", icon: Layers3 },
  { path: "/notes", label: "Notebook", icon: NotebookPen },
  { path: "/habits", label: "Habits", icon: Leaf },
];
const links = [
  ...workspace,
  ...library,
  { path: "/settings", label: "Settings", icon: Settings2 },
];
const aliases: Record<string, string> = {
  "/tasks": "/planner",
  "/calendar": "/planner",
  "/analytics": "/insights",
  "/dsa": "/learning",
  "/cloud": "/learning",
  "/projects": "/learning",
};

function Overview({
  desk,
  now,
  change,
  edit,
  start,
}: {
  start?: (t: StudyTask) => void;
  desk: Desk;
  now: number;
  change: Change;
  edit: (t: StudyTask) => void;
}) {
  const today = dayKey(new Date(now)),
    tasks = dayTasks(desk, today),
    done = tasks.filter((t) => checked(t, today)).length;
  return (
    <>
      <PageTitle eyebrow="Study workspace" title="Your study desk">
        <span className="date-pill">
          <CalendarDays size={16} />
          {fmtDate(today, {
            weekday: "short",
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </span>
      </PageTitle>
      <div className="overview-grid">
        <FocusCard {...{ desk, now, change }} />
        <Glance {...{ desk, now }} />
      </div>
      <Exams desk={desk} change={change} />
      <DeskNotes notes={desk.stickyNotes} change={change} />
      <div className="overview-grid bottom-grid">
        <section className="panel plan-card">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">
                <CalendarCheck2 size={14} />
                Daily planner
              </div>
              <h2>Today’s plan</h2>
            </div>
            <Link className="text-btn" to="/planner">
              View planner
            </Link>
          </div>
          {tasks.length ? (
            <>
              <div className="plan-progress">
                <span>
                  {done} of {tasks.length} complete
                </span>
                <progress
                  aria-label="Tasks complete today"
                  value={done}
                  max={tasks.length}
                />
              </div>
              <TaskRows
                tasks={tasks.slice(0, 4)}
                day={today}
                {...{ edit, change, start }}
              />
              {tasks.length > 4 && (
                <Link className="text-btn extra-tasks" to="/planner">
                  View all {tasks.length} tasks
                </Link>
              )}
            </>
          ) : (
            <Empty icon={CalendarDays} title="Your plan is open">
              Add a task to set aside time for study today.
            </Empty>
          )}
        </section>
        <Rhythm {...{ desk, now }} />
      </div>
      <StudyCalendar sessions={desk.sessions} now={now} />
    </>
  );
}
function Shell() {
  const {
    data: desk,
    error,
    needsLogin,
    toast,
    refresh,
    change,
    offset,
  } = useDesk();
  const [tick, setTick] = useState(Date.now()),
    [sidebarHidden, setSidebarHidden] = useState(() => {
      try {
        return localStorage.getItem("dayzero_sidebar_hidden") === "true";
      } catch {
        return false;
      }
    }),
    [mobile, setMobile] = useState(false),
    [themeOpen, setThemeOpen] = useState(false),
    [task, setTask] = useState<{ day: string; item?: StudyTask } | null>(null);
  const location = useLocation(),
    navigate = useNavigate(),
    path = aliases[location.pathname] || location.pathname,
    nav = links.find((l) => l.path === path);
  const now = tick + offset.current,
    today = dayKey(new Date(now)),
    active = desk?.sessions.find((s) => s.endedAt === null);
  const expired =
    !!active &&
    active.mode === "focus" &&
    totalTime(active, now) >= active.targetMs;
  useEffect(() => {
    setTick(Date.now());
    const timer = setInterval(
      () => setTick(Date.now()),
      active?.intervals.some((i) => i.end === null) ? 500 : 15000,
    );
    return () => clearInterval(timer);
  }, [
    active?.id,
    active?.intervals.length,
    active?.intervals.some((i) => i.end === null),
  ]);
  useEffect(() => {
    if (expired) void refresh();
  }, [expired, refresh]);
  useEffect(() => {
    document.title = active
      ? "Focus session · Dayzero"
      : (nav?.label || "Study desk") + " · Dayzero";
  }, [active?.id, nav?.label]);
  useEffect(() => {
    setMobile(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);
  useEffect(() => {
    if (!mobile) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobile(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [mobile]);
  useEffect(() => {
    const query = matchMedia("(max-width:800px)");
    const resize = () => {
      if (!query.matches) setMobile(false);
    };
    query.addEventListener("change", resize);
    return () => query.removeEventListener("change", resize);
  }, []);
  function add(day = today) {
    setTask({ day });
  }
  function edit(item: StudyTask) {
    setTask({ day: today, item });
  }
  if (!desk)
    return (
      <main className="loading">
        <img src="/kvs-logo.png" alt="" width="44" />
        <h1>Dayzero</h1>
        <p>{error || "Opening your study desk…"}</p>
        {needsLogin && <AccountControl account={null} loginOnly={error==="Sign in to the linked Mac account."} />}
        {error && !needsLogin && (
          <button className="btn primary" onClick={() => void refresh()}>
            Retry connection
          </button>
        )}
      </main>
    );
  const spent = inRange(desk.sessions, today, today, now),
    goal = desk.settings.dailyGoal * 60000;
  const start = active
    ? undefined
    : async (item: StudyTask) => {
        const planned = taskMinutes(item) || 25;
        const saved = await change({
          type: "timer",
          action: "start",
          taskId: item.id,
          subject: labelFor(item.category),
          mode: planned > 240 ? "stopwatch" : "focus",
          minutes: planned,
        });
        if (saved) navigate("/focus");
      };
  const navGroup = (name: string, items: typeof workspace) => (
    <div className="nav-group">
      <div className="nav-caption">{name}</div>
      {items.map(({ path: p, label, icon: Icon }) => (
        <NavLink
          key={p}
          end
          to={p}
          className={"nav-link" + (p === path ? " current" : "")}
        >
          <Icon size={18} />
          {label}
          {p === "/focus" && active && <i className="running-dot" />}
        </NavLink>
      ))}
    </div>
  );
  return (
    <div className={sidebarHidden ? "app sidebar-hidden" : "app"}>
      <a className="skip" href="#content">
        Skip to content
      </a>
      {mobile && (
        <button
          className="scrim"
          onClick={() => setMobile(false)}
          aria-label="Close navigation"
        />
      )}
      <aside
        id="workspace-sidebar"
        className={"sidebar" + (mobile ? " open" : "")}
      >
        <div className="brand-line">
          <Link to="/" className="brand">
            <img src="/kvs-logo.png" width="37" height="37" alt="" />
            <span>Dayzero</span>
          </Link>
          <button
            aria-label="Close navigation"
            className="icon-btn mobile-only"
            onClick={() => setMobile(false)}
          >
            <X />
          </button>
        </div>
        <nav>
          {navGroup("Workspace", workspace)}
          {navGroup("Library", library)}
        </nav>
        <div className="sidebar-tail">
          <Link to="/settings" className="goal-card">
            <span>
              <Target size={16} />
              Daily goal
            </span>
            <strong>
              {duration(spent)} <small>/ {duration(goal)}</small>
            </strong>
            <progress
              aria-label="Daily study goal"
              value={Math.min(goal, spent)}
              max={goal}
            />
          </Link>
          <NavLink
            to="/settings"
            className={"nav-link" + (path === "/settings" ? " current" : "")}
          >
            <Settings2 size={18} />
            Settings
          </NavLink>
          {desk.deviceOnly && <small>Saved in this browser</small>}
          {!desk.accountsUnavailable && <AccountControl account={desk.account} />}
          <div className="local-status">
            <span />
            {desk.account ? "Personal workspace" : "Guest workspace"}
          </div>
        </div>
      </aside>
      <div className="main-area" inert={mobile}>
        <header className="topbar">
          <button
            className="icon-btn mobile-only"
            aria-label="Open navigation"
            onClick={() => setMobile(true)}
          >
            <Menu size={20} />
          </button>
          <div className="crumb">
            <button
              type="button"
              className="icon-btn sidebar-toggle"
              aria-controls="workspace-sidebar"
              aria-expanded={!sidebarHidden}
              aria-label={sidebarHidden ? "Show sidebar" : "Hide sidebar"}
              title={sidebarHidden ? "Show sidebar" : "Hide sidebar"}
              onClick={() => {
                setSidebarHidden(!sidebarHidden);
                try {
                  localStorage.setItem(
                    "dayzero_sidebar_hidden",
                    String(!sidebarHidden),
                  );
                } catch {}
              }}
            >
              <PanelLeft size={17} />
            </button>
            <i />
            <span>My workspace</span>
            <ChevronRight size={13} />
            <b>{nav?.label || "Page"}</b>
          </div>
          <div className="top-actions">
            <LocalClock />
            <button
              className="theme-toggle"
              aria-label="Theme"
              onClick={() => setThemeOpen(true)}
            >
              <Palette size={16} />
              <span>Theme</span>
            </button>
            <button className="btn primary" onClick={() => add()}>
              <Plus size={16} />
              Add task
            </button>
          </div>
        </header>
        <main id="content" className="content">
          {error && (
            <div className="error-bar" role="alert">
              Connection issue · {error}{" "}
              <button onClick={() => void refresh()}>Retry</button>
            </div>
          )}
          {path === "/" ? (
            <Overview {...{ desk, now, change, edit, start }} />
          ) : path === "/planner" ? (
            <Planner {...{ desk, change, edit, add, start }} />
          ) : path === "/focus" ? (
            <FocusRoom {...{ desk, now, change }} />
          ) : path === "/insights" ? (
            <Insights {...{ desk, now }} />
          ) : path === "/learning" ? (
            <Learning
              key={location.pathname}
              {...{ desk, change }}
              initial={
                location.pathname === "/cloud"
                  ? "Cloud & AWS"
                  : location.pathname === "/projects"
                    ? "Projects"
                    : "DSA"
              }
            />
          ) : path === "/notes" ? (
            <Notebook {...{ desk, change }} />
          ) : path === "/habits" ? (
            <Habits {...{ desk, change }} />
          ) : path === "/settings" ? (
            <SettingsPage {...{ desk, change }} />
          ) : (
            <section className="panel">
              <h1>Page not found</h1>
              <Link to="/">Return to overview</Link>
            </section>
          )}
        </main>
      </div>
      {task && (
        <TaskEditor
          task={task.item}
          day={task.day}
          change={change}
          close={() => setTask(null)}
        />
      )}
      {themeOpen && (
        <Modal title="Personalize your desk" close={() => setThemeOpen(false)}>
          <Personalize
            desk={desk}
            change={change}
            close={() => setThemeOpen(false)}
          />
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
export default function App() {
  return (
    <BrowserRouter>
      <Shell />
    </BrowserRouter>
  );
}
