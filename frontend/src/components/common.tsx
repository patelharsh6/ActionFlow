import { Check, Inbox, LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";
import { done } from "../utils";
import type { Task } from "../types";
export function Logo() {
  return (
    <div className="logo">
      <span>
        <svg
          viewBox="0 0 32 32"
          fill="none"
          stroke="white"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 24L15 6h2l10 18M11 21l4 4 11-13" />
        </svg>
      </span>
      ActionFlow
    </div>
  );
}
export function Avatar({ name }: { name?: string }) {
  return (
    <span
      title={name || "Unassigned"}
      className={"avatar a" + ((name?.charCodeAt(0) || 0) % 5)}
    >
      {name
        ?.split(/\s+/)
        .slice(0, 2)
        .map((n) => n[0])
        .join("")
        .toUpperCase() || "?"}
    </span>
  );
}
export function Progress({ tasks }: { tasks: Task[] }) {
  return (
    <div className="progress">
      <progress max={tasks.length || 1} value={done(tasks)} />
      <small>
        {done(tasks)}/{tasks.length} complete
      </small>
    </div>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="empty">
      <Inbox />
      {children}
    </div>
  );
}
export function Loading() {
  return (
    <div role="status" className="p-8 space-y-4">
      <span className="sr-only">Loading</span>
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-24 rounded-xl bg-slate-100 animate-pulse" />
      ))}
    </div>
  );
}
export const Spin = () => <LoaderCircle className="animate-spin" />;
export const Tick = () => (
  <span className="tick">
    <Check />
  </span>
);
