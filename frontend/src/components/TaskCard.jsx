import { isOverdue, PRIORITY_STYLE } from "../utils/constants.js";

export default function TaskCard({ task, members, onOpen, draggable }) {
  const assignee = members.find((m) => m.user._id === task.assignee)?.user;
  const done = task.checklist.filter((item) => item.done).length;

  return (
    <button
      type="button"
      draggable={draggable}
      onDragStart={(e) => e.dataTransfer.setData("text/plain", task._id)}
      onClick={() => onOpen(task._id)}
      className="w-full rounded-lg border border-slate-200 bg-white p-3 text-left shadow-sm hover:border-brand-400"
    >
      <p className="text-sm font-medium">{task.title}</p>
      <div className="mt-2 flex flex-wrap items-center gap-1 text-xs">
        <span className={`rounded px-1.5 py-0.5 capitalize ${PRIORITY_STYLE[task.priority]}`}>{task.priority}</span>
        {task.labels.map((label) => (
          <span key={label} className="rounded bg-brand-50 px-1.5 py-0.5 text-brand-700">
            {label}
          </span>
        ))}
        {task.dueDate && (
          <span className={isOverdue(task) ? "font-semibold text-red-600" : "text-slate-500"}>
            {new Date(task.dueDate).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
          </span>
        )}
        {task.repeat && task.repeat !== "none" && <span title={`Repeats ${task.repeat}`}>🔁</span>}
        {task.checklist.length > 0 && (
          <span className="text-slate-500">
            ✓ {done}/{task.checklist.length}
          </span>
        )}
        {assignee && (
          <span
            title={assignee.username}
            className="ml-auto flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 font-semibold uppercase text-white"
          >
            {assignee.username[0]}
          </span>
        )}
      </div>
    </button>
  );
}
