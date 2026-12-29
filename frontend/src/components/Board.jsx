import TaskCard from "./TaskCard.jsx";
import { STATUSES } from "../utils/constants.js";

export default function Board({ tasks, members, canEdit, onMove, onOpen }) {
  const drop = (status) => (event) => {
    event.preventDefault();
    const id = event.dataTransfer.getData("text/plain");
    const task = tasks.find((t) => t._id === id);
    if (canEdit && task && task.status !== status) onMove(id, { status, order: Date.now() });
  };

  return (
    <div className="flex items-stretch gap-3 overflow-x-auto pb-2">
      {STATUSES.map((status) => {
        const column = tasks.filter((t) => t.status === status.id).sort((a, b) => a.order - b.order);
        return (
          <section
            key={status.id}
            onDragOver={(e) => e.preventDefault()}
            onDrop={drop(status.id)}
            className="flex min-h-[calc(100vh-15rem)] min-w-52 flex-1 flex-col rounded-xl bg-slate-100 p-2"
          >
            <h2 className="mb-2 flex items-center gap-2 px-1 text-sm font-semibold text-slate-700">
              <span className={`h-2 w-2 rounded-full ${status.dot}`} />
              {status.label}
              <span className="ml-auto rounded-full bg-white px-2 text-xs text-slate-500">{column.length}</span>
            </h2>
            <div className="flex-1 space-y-2">
              {column.length === 0 && (
                <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-400">
                  {canEdit ? "Drop tasks here" : "No tasks"}
                </p>
              )}
              {column.map((task) => (
                <div key={task._id}>
                  <TaskCard task={task} members={members} onOpen={onOpen} draggable={canEdit} />
                  {/* Touch screens have no HTML drag and drop. */}
                  {canEdit && (
                    <select
                      className="field mt-1 md:hidden"
                      aria-label={`Move ${task.title}`}
                      value={task.status}
                      onChange={(e) => onMove(task._id, { status: e.target.value, order: Date.now() })}
                    >
                      {STATUSES.map((s) => (
                        <option key={s.id} value={s.id}>{s.label}</option>
                      ))}
                    </select>
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
