import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  FileText,
  Lightbulb,
  Plus,
  Sparkles,
  Trash2,
  Users,
  CalendarDays,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "../components/ui/button";
import { Editor } from "../components/Editor";
import { Spin } from "../components/common";
import type { Fields, Notes, Result, Meeting } from "../types";
import { api, client, refresh } from "../services/api";
import { blank, fields, today } from "../utils";
const sample = `During today's sprint planning meeting, we agreed to launch the beta version next week.

Harsh will complete the authentication API by tomorrow.
Priya will finalize the dashboard design by Friday.
Rahul needs to investigate the payment failure issue urgently.
Someone needs to update the API documentation.

We decided to use MongoDB for the database.
Priya will share the final design with the development team next Monday.
The team discussed possible improvements to customer onboarding.`;
type Draft = {
  key: string;
  selected: boolean;
  ambiguous: boolean;
  data: Fields;
};
const draft = (data = blank, ambiguous = false): Draft => ({
  data,
  selected: true,
  ambiguous,
  key: crypto.randomUUID(),
});
export function NewMeeting() {
  const [input, set] = useState<Notes>({
    title: "",
    meetingDate: today(),
    originalNotes: "",
  });
  const [validation, warn] = useState("");
  const [result, show] = useState<Result>();
  const [items, update] = useState<Draft[]>([]);
  const [approvalId, setId] = useState("");
  const navigate = useNavigate();
  const analyze = useMutation({
    mutationFn: () => api<Result>("/meetings/analyze", "POST", input),
    onSuccess: async (r) => {
      await client.invalidateQueries({ queryKey: ["members"] });
      show(r);
      setId(crypto.randomUUID());
      update(
        r.tasks.map((t) =>
          draft(
            fields({ ...t, status: "TODO", extractedOwnerName: t.ownerName }),
            t.ambiguous,
          ),
        ),
      );
      window.scrollTo(0, 0);
    },
  });
  const selected = items.filter((t) => t.selected);
  const save = useMutation({
    mutationFn: () =>
      api<Meeting>("/meetings", "POST", {
        ...input,
        approvalId,
        summary: result?.summary,
        keyDecisions: result?.keyDecisions,
        tasks: selected.map((t) => t.data),
      }),
    onSuccess: async (m) => {
      await refresh();
      toast.success("Meeting saved");
      navigate("/meetings/" + m._id);
    },
  });
  function patch(key: string, p: Partial<Draft>) {
    update((old) => old.map((t) => (t.key === key ? { ...t, ...p } : t)));
  }
  if (!result)
    return (
      <div className="stack">
        <div>
          <h1>New meeting</h1>
          <p>Paste your notes, then review the action items before saving.</p>
        </div>
        <div className="meetingGrid">
          <form
            className="panel stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (analyze.isPending) return;
              if (!input.title.trim() || !input.originalNotes.trim()) {
                warn("Enter a meeting title and notes before analyzing.");
                return;
              }
              warn("");
              analyze.mutate();
            }}
          >
            {validation &&
              (!input.title.trim() || !input.originalNotes.trim()) && (
                <p role="alert">{validation}</p>
              )}
            <h2>
              <FileText /> Meeting details
            </h2>
            <div className="grid sm:grid-cols-[1fr_170px] gap-4">
              <label>
                Meeting title
                <input
                  disabled={analyze.isPending}
                  required
                  maxLength={300}
                  placeholder="e.g. Sprint planning"
                  value={input.title}
                  onChange={(e) => set({ ...input, title: e.target.value })}
                />
              </label>
              <label>
                Meeting date
                <input
                  type="date"
                  disabled={analyze.isPending}
                  required
                  value={input.meetingDate}
                  onChange={(e) =>
                    set({ ...input, meetingDate: e.target.value })
                  }
                />
              </label>
            </div>
            <div>
              <div className="row">
                <label htmlFor="notes">Meeting notes</label>
                <button
                  type="button"
                  className="link"
                  disabled={analyze.isPending}
                  onClick={() => {
                    if (
                      !input.originalNotes ||
                      confirm("Replace current notes with the example?")
                    )
                      set({
                        ...input,
                        title: "Sprint planning",
                        originalNotes: sample,
                      });
                  }}
                >
                  <ClipboardList />
                  Use Sample Notes
                </button>
              </div>
              <textarea
                id="notes"
                className="notes"
                maxLength={30000}
                required
                disabled={analyze.isPending}
                value={input.originalNotes}
                onChange={(e) =>
                  set({ ...input, originalNotes: e.target.value })
                }
                placeholder="Paste a transcript, bullet points, or rough notes here…"
              />
              <small className="block text-right">
                {input.originalNotes.length.toLocaleString()} / 30,000
              </small>
            </div>
            <div className="row flex-wrap">
              <small>
                Review before saving. AI analysis sends notes to Gemini when
                enabled.
              </small>
              <Button disabled={analyze.isPending}>
                {analyze.isPending ? (
                  <>
                    <Spin />
                    Analyzing notes…
                  </>
                ) : (
                  <>
                    <Sparkles />
                    Analyze Meeting
                    <ArrowRight />
                  </>
                )}
              </Button>
            </div>
            {analyze.isError && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  show({
                    tasks: [],
                    summary: "",
                    keyDecisions: [],
                    fallback: true,
                  });
                  setId(crypto.randomUUID());
                  update([]);
                }}
              >
                Review manually
              </Button>
            )}
          </form>
          <div className="stack">
            <section className="panel tips stack">
              <span className="icon">
                <Sparkles />
              </span>
              <h2>What you’ll get</h2>
              {[
                [
                  Lightbulb,
                  "Summary & decisions",
                  "A concise record of what was agreed.",
                ],
                [Users, "Tasks & owners", "Commitments matched to your team."],
                [
                  CalendarDays,
                  "Deadlines & priority",
                  "Relative dates based on your meeting date.",
                ],
              ].map(([Icon, title, desc]) => {
                const I = Icon as typeof Users;
                return (
                  <div className="flex gap-3" key={String(title)}>
                    <I />
                    <div>
                      <b>{String(title)}</b>
                      <p>{String(desc)}</p>
                    </div>
                  </div>
                );
              })}
            </section>
            <section className="panel">
              <h3>Try a clear commitment</h3>
              <p className="mt-3">
                “Priya will share the final design by Friday.”
              </p>
            </section>
          </div>
        </div>
      </div>
    );
  return (
    <form
      className="stack review"
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target instanceof HTMLInputElement)
          e.preventDefault();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        if (
          !save.isPending &&
          (e.nativeEvent as SubmitEvent).submitter?.hasAttribute("data-approve")
        )
          save.mutate();
      }}
    >
      <button
        type="button"
        className="link self-start"
        onClick={() => {
          if (confirm("Return to notes and discard this review?"))
            show(undefined);
        }}
      >
        <ArrowLeft />
        Back to notes
      </button>
      <div>
        <h1>Review action items</h1>
        <p>
          {input.title} · {input.meetingDate} · {result.tasks.length} extracted
        </p>
      </div>
      {result.fallback && (
        <div className="notice">
          Gemini unavailable · Rule-based fallback. Check every task, owner and
          date.
        </div>
      )}
      <div className="panel stack">
        <h2>
          <Sparkles />
          {result.fallback ? "Meeting" : "AI"} summary
        </h2>
        <p>{result.summary || "No summary available."}</p>
        <h3>Key decisions</h3>
        {result.keyDecisions.length ? (
          result.keyDecisions.map((d, i) => (
            <div className="flex gap-2" key={i}>
              <CheckCircle2 className="text-emerald-600" />
              {d}
            </div>
          ))
        ) : (
          <p>No explicit decisions found.</p>
        )}
      </div>
      <div className="row flex-wrap">
        <h2>Action items ({items.length})</h2>
        <small>
          {selected.filter((t) => !t.data.assignedTo).length} missing owners ·{" "}
          {selected.filter((t) => !t.data.dueDate).length} missing deadlines
        </small>
        <Button
          type="button"
          variant="outline"
          disabled={items.length >= 80}
          onClick={() => {
            update([...items, draft()]);
            requestAnimationFrame(() => {
              const inputs = document.querySelectorAll<HTMLInputElement>(
                ".review fieldset input[required]",
              );
              inputs[inputs.length - 1]?.focus();
            });
          }}
        >
          <Plus />
          Add task
        </Button>
      </div>
      {!items.length && (
        <p>No tasks found. Add one manually or save just the meeting.</p>
      )}
      {items.map(({ data: d, key, selected: s, ambiguous }, i) => (
        <section className="panel stack" key={key}>
          <div className="flex items-center flex-wrap gap-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={s}
                onChange={() => patch(key, { selected: !s })}
              />
              Task {i + 1}
            </label>
            {(!d.assignedTo || !d.dueDate) && (
              <span className="badge">Needs Review</span>
            )}
            {!d.assignedTo && (
              <span className="badge warn">
                {ambiguous ? "Ambiguous Owner" : "Missing Owner"}
              </span>
            )}
            {!d.dueDate && <span className="badge warn">Missing Deadline</span>}
            <button
              type="button"
              className="ml-auto"
              aria-label="Remove task"
              onClick={() => update(items.filter((t) => t.key !== key))}
            >
              <Trash2 />
            </button>
          </div>
          <Editor
            review
            value={d}
            disabled={!s || save.isPending}
            change={(data) => patch(key, { data })}
          />
        </section>
      ))}
      <div className="panel row sticky bottom-3 flex-wrap" aria-live="polite">
        <b>
          {selected.length} of {items.length} selected
        </b>
        <Button data-approve="" disabled={save.isPending}>
          {save.isPending ? <Spin /> : <CheckCircle2 />}
          {selected.length ? "Approve and save" : "Save meeting only"}
        </Button>
      </div>
    </form>
  );
}
