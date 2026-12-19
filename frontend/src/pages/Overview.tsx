import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CircleDashed,
  ClipboardList,
  Copy,
  FileText,
  RotateCw,
  Search,
  TriangleAlert,
  Users,
} from "lucide-react";
import { useWorkspace } from "../hooks/useWorkspace";
import { api, client, copy } from "../services/api";
import { format, late, today, done } from "../utils";
import {
  statuses,
  type Task,
  type Meeting,
  type MeetingSummary,
} from "../types";
import { Avatar, Empty, Loading, Progress } from "../components/common";
import { Button } from "../components/ui/button";
function Rows({ tasks }: { tasks: Task[] }) {
  const { edit, members } = useWorkspace();
  return tasks.length ? (
    tasks.map((t) => (
      <button key={t._id} className="line" onClick={() => edit(t)}>
        <i className={"dot " + t.status} title={statuses[t.status]} />
        <b className="flex-1">{t.title}</b>
        <small className={late(t) ? "late" : ""}>{format(t.dueDate)}</small>
        <Avatar name={members.find((m) => m.id === t.assignedTo)?.name} />
      </button>
    ))
  ) : (
    <Empty>No tasks to show</Empty>
  );
}
function History({ list }: { list: MeetingSummary[] }) {
  const { members, tasks } = useWorkspace();
  return list.length ? (
    list.map((m) => (
      <Link className="line" to={"/meetings/" + m._id} key={m._id}>
        <span className="icon">
          <FileText />
        </span>
        <div className="flex-1">
          <b>{m.title}</b>
          <small>
            {format(m.meetingDate)} ·{" "}
            {members.find((u) => u.id === m.createdBy)?.name}
          </small>
        </div>
        <Progress tasks={tasks.filter((t) => t.meetingId === m._id)} />
      </Link>
    ))
  ) : (
    <Empty>
      No meetings found <Link to="/new">Create a meeting</Link>
    </Empty>
  );
}
export function Dashboard() {
  const { user, admin, tasks, stats: s, meetings, members } = useWorkspace();
  const percent = s.total ? Math.round((100 * s.completed) / s.total) : 0;
  const upcoming = tasks
    .filter(
      (t) => t.status !== "COMPLETED" && t.dueDate && t.dueDate >= today(),
    )
    .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!));
  const metrics = [
    {
      Icon: ClipboardList,
      label: admin ? "Total tasks" : "Assigned to me",
      value: s.total,
    },
    { Icon: CheckCircle2, label: "Completed", value: s.completed },
    {
      Icon: CircleDashed,
      label: admin ? "In progress" : "Pending",
      value: admin ? s.active : s.total - s.completed,
    },
    { Icon: TriangleAlert, label: "Overdue", value: s.overdue },
  ];
  return (
    <div className="stack">
      <div>
        <h1>Welcome, {user.name.split(" ")[0]}</h1>
        <p>
          {admin
            ? "Track your team’s progress and upcoming work."
            : "Here’s what’s on your plate."}
        </p>
      </div>
      {admin && !meetings.length && (
        <div className="panel banner row flex-wrap">
          <div>
            <h2>Turn meetings into action.</h2>
            <p>Try sample notes or paste your own to extract tasks.</p>
          </div>
          <Button asChild>
            <Link to="/new">
              New Meeting <ArrowRight />
            </Link>
          </Button>
        </div>
      )}
      <div className="stats">
        {metrics.map(({ Icon, label, value }, i) => (
          <div className="panel" key={label}>
            <span className={"icon a" + i}>
              <Icon />
            </span>
            <p>{label}</p>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <section className="panel">
        <div className="row mb-4">
          <h2>{admin ? "Team" : "My"} completion</h2>
          <strong>{percent}%</strong>
        </div>
        <progress value={percent} max={100} />
        <small className="mt-2">
          {s.completed} of {s.total} tasks complete
        </small>
      </section>
      <div className="grid lg:grid-cols-2 gap-5">
        <section className="panel">
          <h2>
            <CalendarDays />
            Upcoming deadlines
          </h2>
          <Rows tasks={upcoming.slice(0, 6)} />
        </section>
        {admin ? (
          <section className="panel">
            <div className="row">
              <h2>Recent meetings</h2>
              <Link to="/meetings">View all</Link>
            </div>
            <History list={meetings.slice(0, 4)} />
          </section>
        ) : (
          <section className="panel">
            <div className="row">
              <h2>My tasks</h2>
              <Link to="/mine">View all</Link>
            </div>
            <Rows tasks={tasks.slice(0, 6)} />
          </section>
        )}
      </div>
      {admin && (
        <section className="panel">
          <h2>
            <Users />
            Team workload
          </h2>
          {members.map((m) => {
            const list = tasks.filter((t) => t.assignedTo === m.id);
            return (
              <div className="line" key={m.id}>
                <Avatar name={m.name} />
                <b className="flex-1">{m.name}</b>
                <progress
                  className="max-w-[30%]"
                  value={list.length - done(list)}
                  max={Math.max(1, tasks.length - s.completed)}
                />
                <small>{list.length - done(list)} open</small>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
export function Meetings() {
  const { meetings } = useWorkspace();
  const [q, set] = useState("");
  return (
    <div className="stack">
      <h1>Meeting history</h1>
      <div className="input">
        <Search />
        <input
          aria-label="Search meetings"
          placeholder="Search meetings"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
      </div>
      <div className="panel">
        <History
          list={meetings.filter((m) =>
            m.title.toLowerCase().includes(q.toLowerCase()),
          )}
        />
      </div>
    </div>
  );
}
export function Details() {
  const { id } = useParams();
  const { tasks, members } = useWorkspace();
  const { data: m, error } = useQuery({
    queryKey: ["meeting", id],
    queryFn: () => api<Meeting>("/meetings/" + id),
  });
  const list = tasks.filter((t) => t.meetingId === id);
  if (error)
    return (
      <Empty>
        {error.message}
        <Link to="/meetings">Meeting history</Link>
      </Empty>
    );
  if (!m) return <Loading />;
  return (
    <div className="stack">
      <div>
        <h1>{m.title}</h1>
        <p>
          {format(m.meetingDate)} · Created by{" "}
          {members.find((u) => u.id === m.createdBy)?.name}
        </p>
      </div>
      <section className="panel stack">
        <div className="row">
          <h2>Summary</h2>
          <Button
            variant="outline"
            disabled={!m.summary}
            onClick={() => copy([m.summary, ...m.keyDecisions].join("\n"))}
          >
            <Copy />
            Copy summary
          </Button>
        </div>
        <p>{m.summary || "No summary"}</p>
        <h3>Key decisions</h3>
        {m.keyDecisions.length ? (
          m.keyDecisions.map((d, i) => <p key={i}>• {d}</p>)
        ) : (
          <p>No recorded decisions</p>
        )}
      </section>
      <section className="panel">
        <div className="row">
          <h2>Action items</h2>
          <Progress tasks={list} />
        </div>
        <Rows tasks={list} />
      </section>
      <details className="panel">
        <summary>Original meeting notes</summary>
        <p className="whitespace-pre-wrap mt-4">{m.originalNotes}</p>
      </details>
    </div>
  );
}
export function Team() {
  const { workspace, members, tasks, user } = useWorkspace();
  const invite = useMutation({
    mutationFn: () => api("/invite", "POST"),
    onSuccess: () => client.invalidateQueries({ queryKey: ["me"] }),
  });
  return (
    <div className="stack">
      <h1>Team members</h1>
      <section className="panel stack">
        <h2>Invite a teammate</h2>
        {user.expiresAt ? (
          <p>Invitations are disabled for demo workspaces.</p>
        ) : (
          <>
            <p>Share this code with someone you want to join as a member.</p>
            <div className="flex gap-3 items-center flex-wrap">
              <code>{workspace!.invitationCode}</code>
              <Button onClick={() => copy(workspace!.invitationCode!)}>
                <Copy />
                Copy code
              </Button>
              <Button
                variant="outline"
                disabled={invite.isPending}
                onClick={() =>
                  confirm("Invalidate the old invitation code?") &&
                  invite.mutate()
                }
              >
                <RotateCw />
                Regenerate
              </Button>
            </div>
          </>
        )}
      </section>
      <section className="panel">
        {members.map((m) => (
          <div key={m.id} className="line flex-wrap teammate">
            <Avatar name={m.name} />
            <div className="flex-1">
              <b>{m.name}</b>
              {!user.expiresAt && <small>{m.email}</small>}
            </div>
            <span className="badge">{m.role}</span>
            <Progress tasks={tasks.filter((t) => t.assignedTo === m.id)} />
          </div>
        ))}
      </section>
    </div>
  );
}
