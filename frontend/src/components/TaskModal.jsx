import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import api, { errorMessage } from "../utils/api.js";
import { PRIORITIES, REPEATS, STATUSES } from "../utils/constants.js";

// <input type="datetime-local"> wants local time without a timezone suffix.
const toLocalInput = (iso) => {
  if (!iso) return "";
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export default function TaskModal({ projectId, task, members, canEdit, onClose, onSave, onDelete }) {
  const [initial] = useState(() => ({
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    repeat: task.repeat ?? "none",
    assignee: task.assignee || "",
    labels: task.labels.join(", "),
    dueDate: toLocalInput(task.dueDate),
    checklist: task.checklist.map(({ text, done }) => ({ text, done })),
  }));
  const [form, setForm] = useState(initial);
  const [item, setItem] = useState("");
  const [comment, setComment] = useState("");
  const sending = useRef(false);
  const [activity, setActivity] = useState([]);
  const url = `/projects/${projectId}/tasks/${task._id}`;

  useEffect(() => {
    api
      .get(`${url}/activity`)
      .then(({ data }) => setActivity(data.activity))
      .catch((e) => toast.error(errorMessage(e)));
  }, [url]);

  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value });

  const save = async (event) => {
    event.preventDefault();
    const checklist = item.trim() ? [...form.checklist, { text: item.trim(), done: false }] : form.checklist;
    const values = { ...form, checklist };
    // Only what the user edited is sent, so a teammate's newer changes survive.
    const changed = Object.fromEntries(
      Object.entries(values).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(initial[key]))
    );
    if ("assignee" in changed) changed.assignee = changed.assignee || null;
    if ("labels" in changed) changed.labels = changed.labels.split(",").map((l) => l.trim()).filter(Boolean);
    if ("dueDate" in changed) changed.dueDate = changed.dueDate ? new Date(changed.dueDate).toISOString() : null;
    if ("checklist" in changed) changed.checklistWas = initial.checklist;
    if (!Object.keys(changed).length || (await onSave(task._id, changed))) onClose();
  };

  const addItem = () => {
    if (!item.trim()) return;
    setForm({ ...form, checklist: [...form.checklist, { text: item.trim(), done: false }] });
    setItem("");
  };

  const addComment = async () => {
    if (!comment.trim() || sending.current) return;
    sending.current = true;
    try {
      const { data } = await api.post(`${url}/comments`, { message: comment });
      setActivity((current) => [data.comment, ...current]);
      setComment("");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      sending.current = false;
    }
  };

  return (
    <div className="fixed inset-0 z-10 flex justify-end bg-slate-900/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className="h-full w-full max-w-lg overflow-y-auto bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <form onSubmit={save} className="space-y-3">
          <fieldset disabled={!canEdit} className="space-y-3">
            <input className="field text-lg font-semibold" aria-label="Title" required value={form.title} onChange={set("title")} />
            <textarea className="field" rows={3} placeholder="Description" value={form.description} onChange={set("description")} />
            <div className="grid grid-cols-2 gap-2">
              <select className="field" aria-label="Status" value={form.status} onChange={set("status")}>
                {STATUSES.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
              <select className="field capitalize" aria-label="Priority" value={form.priority} onChange={set("priority")}>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              <select className="field" aria-label="Assignee" value={form.assignee} onChange={set("assignee")}>
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.user._id} value={m.user._id}>{m.user.username}</option>
                ))}
              </select>
              <input className="field" type="datetime-local" aria-label="Due date" value={form.dueDate} onChange={set("dueDate")} />
            </div>
            <select className="field" aria-label="Repeat" value={form.repeat} onChange={set("repeat")}>
              {REPEATS.map((r) => (
                <option key={r} value={r}>{r === "none" ? "Does not repeat" : `Repeats ${r}`}</option>
              ))}
            </select>
            <input className="field" placeholder="Labels, comma separated" value={form.labels} onChange={set("labels")} />

            <div>
              <h3 className="mb-1 text-sm font-semibold">Checklist</h3>
              {form.checklist.map((entry, index) => (
                <label key={index} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={entry.done}
                    onChange={() =>
                      setForm({
                        ...form,
                        checklist: form.checklist.map((c, i) => (i === index ? { ...c, done: !c.done } : c)),
                      })
                    }
                  />
                  <span className={`flex-1 ${entry.done ? "text-slate-400 line-through" : ""}`}>{entry.text}</span>
                  <button
                    type="button"
                    className="text-slate-400 hover:text-red-600"
                    aria-label={`Remove ${entry.text}`}
                    onClick={() => setForm({ ...form, checklist: form.checklist.filter((_, i) => i !== index) })}
                  >
                    ×
                  </button>
                </label>
              ))}
              <div className="mt-1 flex gap-2">
              <input
                className="field"
                placeholder="Add a checklist item"
                value={item}
                onChange={(e) => setItem(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addItem();
                  }
                }}
              />
              <button type="button" className="btn-ghost" onClick={addItem}>Add</button>
              </div>
            </div>
          </fieldset>
          <div className="flex gap-2">
            {canEdit && <button className="btn">Save</button>}
            <button type="button" className="btn-ghost" onClick={onClose}>Close</button>
            {canEdit && (
              <button
                type="button"
                className="btn-ghost ml-auto text-red-600"
                onClick={() => window.confirm("Delete this task?") && onDelete(task._id)}
              >
                Delete
              </button>
            )}
          </div>
        </form>

        <h3 className="mb-2 mt-6 text-sm font-semibold">Activity</h3>
        {canEdit && (
          <div className="mb-3 flex gap-2">
            <input className="field" placeholder="Write a comment" value={comment} onChange={(e) => setComment(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addComment()} />
            <button type="button" className="btn" onClick={addComment}>Send</button>
          </div>
        )}
        <ul className="space-y-2 text-sm">
          {activity.map((entry) => (
            <li key={entry._id} className={entry.type === "comment" ? "rounded-lg bg-slate-100 p-2" : "text-slate-500"}>
              <span className="font-medium">{entry.user?.username ?? "Someone"}</span>{" "}
              {entry.type === "comment" ? <p>{entry.message}</p> : entry.message}
              <span className="block text-xs text-slate-400">{new Date(entry.createdAt).toLocaleString()}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
