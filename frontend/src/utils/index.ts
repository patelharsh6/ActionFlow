import type { Fields, Task } from "../types";
export const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};
export const format = (d?: string | null) =>
  d
    ? new Date(d + "T00:00:00").toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        ...(d.slice(0, 4) !== today().slice(0, 4) ? { year: "numeric" } : {}),
      })
    : "No deadline";
export const late = (t: Fields) =>
  t.status !== "COMPLETED" && t.dueDate && t.dueDate < today();
export const done = (tasks: Task[]) =>
  tasks.filter((t) => t.status === "COMPLETED").length;
export const blank: Fields = {
  title: "",
  description: "",
  dueDate: null,
  assignedTo: null,
  extractedOwnerName: null,
  sourceText: "",
  priority: "MEDIUM",
  status: "TODO",
};
export function fields(t: Fields): Fields {
  return Object.fromEntries(
    Object.entries(blank).map(([k, v]) => [k, t[k as keyof Fields] ?? v]),
  ) as Fields;
}
