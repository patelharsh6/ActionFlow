import { useState } from "react";
import {
  DndContext,
  DragOverlay,
  pointerWithin,
  useDraggable,
  useDroppable,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import * as Dialog from "@radix-ui/react-dialog";
import { useMutation } from "@tanstack/react-query";
import {
  CalendarDays,
  GripVertical,
  Search,
  Send,
  Trash2,
  X,
  Plus,
  Download,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "../hooks/useWorkspace";
import { Editor, StatusMenu } from "../components/Editor";
import { Avatar, Progress } from "../components/common";
import { Button } from "../components/ui/button";
import { api, client, refreshTasks } from "../services/api";
import { blank, fields, format, late } from "../utils";
import { priorities, statuses, type Status, type Task } from "../types";
type Move = (id: string, status: Status) => void;
function Card({
  task: t,
  saving,
  move,
}: {
  task: Task;
  saving: boolean;
  move: Move;
}) {
  const { members, edit } = useWorkspace();
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: t._id,
    disabled: saving,
  });
  const owner = members.find((m) => m.id === t.assignedTo);
  return (
    <article
      ref={setNodeRef}
      className={"card stack" + (isDragging ? " dragging" : "")}
      aria-busy={saving}
      onPointerDown={(event) => {
        const target = event.target as Element;
        if (
          target.closest("select") ||
          (event.pointerType === "touch" && !target.closest(".drag-handle"))
        )
          return;
        listeners?.onPointerDown?.(event);
      }}
    >
      <div className="row">
        <span className={"badge " + t.priority}>{priorities[t.priority]}</span>
        <button
          {...attributes}
          disabled={saving}
          aria-label="Drag task"
          tabIndex={-1}
          title="Drag or use the status menu"
          className="drag-handle touch-none cursor-grab"
        >
          <GripVertical />
        </button>
      </div>
      <button className="title" disabled={saving} onClick={() => edit(t)}>
        {t.title}
      </button>
      <div className="row">
        <small className={late(t) ? "late" : ""}>
          <CalendarDays />
          {late(t) ? "Overdue · " : ""}
          {format(t.dueDate)}
        </small>
        <Avatar name={owner?.name} />
      </div>
      <StatusMenu
        value={t.status}
        disabled={saving}
        change={(status) => move(t._id, status)}
      />
    </article>
  );
}
function Column({
  tasks,
  status,
  pending,
  move,
}: {
  tasks: Task[];
  status: Status;
  pending: Record<string, Status>;
  move: Move;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const { admin, edit } = useWorkspace();
  return (
    <div ref={setNodeRef} className={"lane " + (isOver ? "over" : "")}>
      <div className="flex items-center gap-2 mb-4">
        <i className={"dot " + status} />
        <b>{statuses[status]}</b>
        <span className="count">{tasks.length}</span>
        {admin && status === "TODO" && (
          <button
            className="ml-auto"
            aria-label="Create task"
            onClick={() => edit()}
          >
            <Plus />
          </button>
        )}
      </div>
      {tasks.map((t) => (
        <Card task={t} key={t._id} saving={!!pending[t._id]} move={move} />
      ))}
      {!tasks.length && <p className="dashed">No tasks here</p>}
    </div>
  );
}
export function Board({ mine = false }: { mine?: boolean }) {
  const { tasks, members, meetings, user, admin } = useWorkspace();
  const reset = { query: "", owner: "", status: "", priority: "", meeting: "" };
  const [filters, set] = useState(reset);
  const { query, owner, status, priority, meeting } = filters;
  const [dragging, setDragging] = useState<Task | null>(null);
  // Pending moves stay visible during refetches, independently for each card.
  const [pending, setPending] = useState<Record<string, Status>>({});
  const change = useMutation({
    mutationFn: ({ id, status }: { id: string; status: Status }) =>
      api<Task>("/tasks/" + id + "/status", "PATCH", { status }),
    onSuccess: async (updated) => {
      await client.cancelQueries({ queryKey: ["tasks"] });
      client.setQueryData<Task[]>(["tasks"], (current) =>
        current?.map((t) => (t._id === updated._id ? updated : t)),
      );
      void client.invalidateQueries({ queryKey: ["stats"] });
    },
    onSettled: (_, error, { id }) => {
      setPending((old) => {
        const next = { ...old };
        delete next[id];
        return next;
      });
      if (error) void refreshTasks();
    },
  });
  const move: Move = (id, status) => {
    if (pending[id] || tasks.find((t) => t._id === id)?.status === status)
      return;
    setPending((old) => ({ ...old, [id]: status }));
    change.mutate({ id, status });
  };
  const list = tasks
    .map((t) => (pending[t._id] ? { ...t, status: pending[t._id] } : t))
    .filter(
      (t) =>
        (!mine || t.assignedTo === user.id) &&
        (!owner || (t.assignedTo || "none") === owner) &&
        (!priority || t.priority === priority) &&
        (!status || t.status === status) &&
        (!meeting || (t.meetingId || "none") === meeting) &&
        t.title.toLowerCase().includes(query.toLowerCase()),
    );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );
  function filter(key: keyof typeof reset, choices: string[][]) {
    return (
      <select
        aria-label={"Filter by " + key}
        value={filters[key]}
        onChange={(e) => set({ ...filters, [key]: e.target.value })}
      >
        <option value="">
          All{" "}
          {key === "priority"
            ? "priorities"
            : key === "status"
              ? "statuses"
              : key + "s"}
        </option>
        {choices.map(([id, name]) => (
          <option value={id} key={id}>
            {name}
          </option>
        ))}
      </select>
    );
  }
  function download() {
    const rows = [
      ["Title", "Owner", "Status", "Priority", "Deadline"],
      ...list.map((t) => [
        t.title,
        members.find((m) => m.id === t.assignedTo)?.name || "",
        statuses[t.status],
        priorities[t.priority],
        t.dueDate || "",
      ]),
    ];
    const csv = rows
      .map((row) =>
        row
          .map(
            (s) =>
              '"' +
              (/^[\s=+@-]/.test(s) ? "'" : "") +
              s.replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    a.download = "actionflow.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <div className="stack">
      <div className="row flex-wrap">
        <h1>{mine ? "My tasks" : "Task board"}</h1>
        <Progress tasks={list} />
      </div>
      <div className="filters">
        <div className="input">
          <Search />
          <input
            aria-label="Search tasks"
            placeholder="Search tasks"
            value={query}
            onChange={(e) => set({ ...filters, query: e.target.value })}
          />
        </div>
        {!mine &&
          filter("owner", [
            ["none", "Unassigned"],
            ...members.map((m) => [m.id, m.name]),
          ])}
        {filter("status", Object.entries(statuses))}
        {filter("priority", Object.entries(priorities))}
        {admin &&
          filter("meeting", [
            ["none", "Manual"],
            ...meetings.map((m) => [m._id, m.title]),
          ])}
        <button className="link" onClick={() => set(reset)}>
          Clear filters
        </button>
        <button className="link" onClick={download}>
          <Download />
          CSV
        </button>
      </div>
      <DndContext
        sensors={sensors}
        collisionDetection={pointerWithin}
        onDragStart={({ active }) =>
          setDragging(list.find((t) => t._id === active.id) ?? null)
        }
        onDragCancel={() => setDragging(null)}
        onDragEnd={({ active, over }) => {
          setDragging(null);
          if (over) move(String(active.id), over.id as Status);
        }}
      >
        <div className="board">
          {(Object.keys(statuses) as Status[])
            .filter((s) => !status || s === status)
            .map((s) => (
              <Column
                key={s}
                pending={pending}
                move={move}
                tasks={list.filter((t) => t.status === s)}
                status={s}
              />
            ))}
        </div>
        <DragOverlay dropAnimation={null}>
          {dragging && (
            <div className="card stack drag-preview" aria-hidden="true">
              <span className={"badge " + dragging.priority}>
                {priorities[dragging.priority]}
              </span>
              <b>{dragging.title}</b>
              <small>
                <CalendarDays />
                {format(dragging.dueDate)}
              </small>
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
export function TaskModal({
  task,
  close,
}: {
  task?: Task | null;
  close: () => void;
}) {
  const { admin, user } = useWorkspace();
  const [v, set] = useState(
    task
      ? fields(task)
      : {
          ...blank,
          assignedTo: window.location.pathname === "/mine" ? user.id : null,
        },
  );
  const [text, write] = useState("");
  const path = "/tasks" + (task ? "/" + task._id : "");
  const save = useMutation({
    mutationFn: (remove: boolean) =>
      remove
        ? api(path, "DELETE")
        : admin
          ? api(path, task ? "PUT" : "POST", v)
          : api(path + "/status", "PATCH", { status: v.status }),
    onSuccess: async (_, removed) => {
      await refreshTasks();
      close();
      toast.success(removed ? "Task deleted" : "Task saved");
    },
  });
  const comment = useMutation({
    mutationFn: () => api(path + "/comments", "POST", { text }),
    onSuccess: () => {
      write("");
      return refreshTasks();
    },
  });
  return (
    <Dialog.Root open onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          className="panel modal stack"
          aria-describedby={undefined}
        >
          <div className="row">
            <Dialog.Title>{task ? "Task details" : "New task"}</Dialog.Title>
            <Dialog.Close aria-label="Close">
              <X />
            </Dialog.Close>
          </div>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (!save.isPending) save.mutate(false);
            }}
          >
            <Editor value={v} change={set} disabled={!admin} />
            <label>
              Status
              <StatusMenu
                value={v.status}
                change={(status) => set({ ...v, status })}
              />
            </label>
            <div className="row">
              {task && admin && (
                <Button
                  disabled={save.isPending}
                  type="button"
                  variant="danger"
                  onClick={() =>
                    confirm("Permanently delete this task?") &&
                    save.mutate(true)
                  }
                >
                  <Trash2 />
                  Delete
                </Button>
              )}
              <Button className="ml-auto" disabled={save.isPending}>
                {task ? "Save changes" : "Create task"}
              </Button>
            </div>
          </form>
          {task && (
            <>
              <h3>Comments ({task.comments.length})</h3>
              {task.comments.map((c, i) => (
                <div className="comment" key={i}>
                  <b>{c.name}</b> · {new Date(c.createdAt).toLocaleString()}
                  <p>{c.text}</p>
                </div>
              ))}
              <form
                className="row"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (text.trim() && !comment.isPending) comment.mutate();
                }}
              >
                <input
                  aria-label="Add a comment"
                  placeholder="Add a comment"
                  required
                  maxLength={2000}
                  value={text}
                  onChange={(e) => write(e.target.value)}
                />
                <Button
                  aria-label="Send comment"
                  disabled={!text.trim() || comment.isPending}
                >
                  <Send />
                </Button>
              </form>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
