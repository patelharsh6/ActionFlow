import { useState, useRef, useEffect } from "react";
import { useQueries } from "@tanstack/react-query";
import {
  Link,
  NavLink,
  Navigate,
  Routes,
  Route,
  useLocation,
} from "react-router-dom";
import {
  LayoutDashboard,
  SquarePen,
  Files,
  Columns3,
  ListChecks,
  Users,
  LogOut,
  Plus,
  Menu,
  Building2,
  X,
} from "lucide-react";
import type { Me, MeetingSummary, Member, Stats, Task } from "../types";
import { Context } from "../hooks/useWorkspace";
import { api, logout, refresh } from "../services/api";
import { today } from "../utils";
import { Avatar, Logo, Loading } from "../components/common";
import { Button } from "../components/ui/button";
import { Dashboard, Team, Meetings, Details } from "../pages/Overview";
import { Board, TaskModal } from "../pages/Board";
import { NewMeeting } from "../pages/NewMeeting";
export function Workspace({ me }: { me: Me }) {
  const { admin, user, workspace } = me;
  const [active, set] = useState<Task | null | undefined>();
  const [open, toggle] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const closer = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    closer.current?.focus();
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") toggle(false);
    };
    const resize = () => {
      if (window.innerWidth > 880) toggle(false);
    };
    const trigger = opener.current;
    window.addEventListener("keydown", escape);
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("keydown", escape);
      window.removeEventListener("resize", resize);
      trigger?.focus();
    };
  }, [open]);
  const path = useLocation().pathname;
  const queries = useQueries({
    queries: [
      { queryKey: ["tasks"], queryFn: () => api<Task[]>("/tasks") },
      {
        queryKey: ["stats", today()],
        queryFn: () => api<Stats>("/dashboard?today=" + today()),
      },
      {
        queryKey: ["members"],
        queryFn: () => api<Member[]>("/members"),
        enabled: admin,
      },
      {
        queryKey: ["meetings"],
        queryFn: () => api<MeetingSummary[]>("/meetings"),
        enabled: admin,
      },
    ],
  });
  const [tasks, stats, members, meetings] = queries;
  const pages = [
    { to: "/", title: "Dashboard", Icon: LayoutDashboard, el: <Dashboard /> },
    {
      to: "/new",
      title: "New Meeting",
      Icon: SquarePen,
      el: <NewMeeting />,
      restricted: true,
    },
    {
      to: "/meetings",
      title: "Meetings",
      Icon: Files,
      el: <Meetings />,
      restricted: true,
    },
    {
      to: "/board",
      title: "Task Board",
      Icon: Columns3,
      el: <Board key="all" />,
      restricted: true,
    },
    {
      to: "/mine",
      title: "My Tasks",
      Icon: ListChecks,
      el: <Board key="mine" mine />,
    },
    {
      to: "/team",
      title: "Team Members",
      Icon: Users,
      el: <Team />,
      restricted: true,
    },
  ].filter((p) => admin || !p.restricted);
  const edit = (t?: Task) => set(t ?? null);
  return (
    <div className="shell">
      {open && (
        <button
          className="overlay"
          aria-label="Close navigation"
          onClick={() => toggle(false)}
        />
      )}
      <aside className={open ? "open" : ""}>
        <Logo />
        <button
          className="mobile absolute right-3 top-6"
          ref={closer}
          aria-label="Close"
          onClick={() => toggle(false)}
        >
          <X />
        </button>
        <div className="workspace">
          <Building2 />
          {workspace?.name}
        </div>
        <nav>
          {pages.map(({ to, title, Icon }) => (
            <NavLink key={to} to={to} onClick={() => toggle(false)}>
              <Icon />
              {title}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto">
          {user.expiresAt && (
            <div className="notice mb-4">Demo · 2-hour access</div>
          )}
          <div className="flex items-center gap-3">
            <Avatar name={user.name} />
            <div className="min-w-0 flex-1">
              <b className="block truncate">{user.name}</b>
              <small>{admin ? "Admin" : "Member"}</small>
            </div>
            <button aria-label="Sign out" title="Sign out" onClick={logout}>
              <LogOut />
            </button>
          </div>
        </div>
      </aside>
      <main inert={open}>
        <header>
          <button
            className="mobile"
            ref={opener}
            aria-expanded={open}
            aria-label="Open navigation"
            onClick={() => toggle(true)}
          >
            <Menu />
          </button>
          <strong>
            {pages.find((p) => p.to === path)?.title || "Meeting details"}
          </strong>
          <small className="ml-3 hidden md:block">/ {workspace?.name}</small>
          <div className="ml-auto" />
          {admin &&
            path !== "/new" &&
            (path === "/board" || path === "/mine" ? (
              <Button onClick={() => edit()}>
                <Plus />
                New Task
              </Button>
            ) : (
              <Button asChild>
                <Link to="/new">
                  <Plus />
                  New Meeting
                </Link>
              </Button>
            ))}
          <Avatar name={user.name} />
        </header>
        <div className="content">
          {queries.some((q) => q.isError && !q.data) ? (
            <div className="panel">
              Unable to load workspace.{" "}
              <button onClick={() => refresh()}>Retry</button>
            </div>
          ) : !tasks.data ||
            !stats.data ||
            (admin && (!members.data || !meetings.data)) ? (
            <Loading />
          ) : (
            <Context.Provider
              value={{
                ...me,
                tasks: tasks.data,
                stats: stats.data,
                members: members.data || [user],
                meetings: meetings.data || [],
                edit,
              }}
            >
              <Routes>
                {pages.map((p) => (
                  <Route path={p.to} element={p.el} key={p.to} />
                ))}
                {admin && <Route path="/meetings/:id" element={<Details />} />}
                <Route path="*" element={<Navigate replace to="/" />} />
              </Routes>
              {active !== undefined && (
                <TaskModal
                  task={tasks.data.find((t) => t._id === active?._id) ?? active}
                  close={() => set(undefined)}
                />
              )}
            </Context.Provider>
          )}
        </div>
      </main>
    </div>
  );
}
