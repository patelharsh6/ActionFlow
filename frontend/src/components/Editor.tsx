import { useWorkspace } from "../hooks/useWorkspace";
import { priorities, statuses, type Fields, type Status } from "../types";
export function StatusMenu({
  value,
  change,
  disabled,
}: {
  value: Status;
  change: (s: Status) => void;
  disabled?: boolean;
}) {
  return (
    <select
      aria-label="Task status"
      className={"status " + value}
      value={value}
      disabled={disabled}
      onChange={(e) => change(e.target.value as Status)}
    >
      {Object.entries(statuses).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  );
}
export function Editor({
  value: v,
  change,
  review = false,
  disabled = false,
}: {
  value: Fields;
  change: (v: Fields) => void;
  review?: boolean;
  disabled?: boolean;
}) {
  const { members } = useWorkspace();
  function bind(key: keyof Fields) {
    return {
      value: v[key] ?? "",
      onChange: (
        e: React.ChangeEvent<
          HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
        >,
      ) =>
        change({
          ...v,
          [key]:
            e.target.value ||
            (["assignedTo", "dueDate"].includes(key) ? null : ""),
        }),
    };
  }
  return (
    <fieldset disabled={disabled} className="stack">
      <label>
        Task title
        <input
          required
          pattern=".*\S.*"
          maxLength={300}
          placeholder="What needs to happen?"
          {...bind("title")}
        />
      </label>
      <label>
        Description
        <textarea
          rows={2}
          maxLength={3000}
          placeholder="Add context or acceptance criteria"
          {...bind("description")}
        />
      </label>
      <div className="fields">
        <label>
          Owner
          <select {...bind("assignedTo")}>
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
                {members.filter((x) => x.name === m.name).length > 1
                  ? " · " + m.email
                  : ""}
              </option>
            ))}
          </select>
        </label>
        <label>
          Deadline
          <input type="date" {...bind("dueDate")} />
        </label>
        <label>
          Priority
          <select {...bind("priority")}>
            {Object.entries(priorities).map(([k, v]) => (
              <option value={k} key={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>
      {v.extractedOwnerName && (
        <small>Owner in notes · {v.extractedOwnerName}</small>
      )}
      {(review || v.sourceText) && (
        <label>
          Source sentence
          <textarea rows={2} maxLength={3000} {...bind("sourceText")} />
        </label>
      )}
    </fieldset>
  );
}
