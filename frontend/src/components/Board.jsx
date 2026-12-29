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
    <div className="flex gap-3 overflow-x-auto pb-4">
      {STATUSES.map((status) => {
        const column = tasks.filter((t) => t.status === status.id);
        return (
          <section
            key={status.id}
            onDragOver={(e) => e.preventDefault()}
            onDrop={drop(status.id)}
            className="min-h-[20rem] w-64 shrink-0 rounded-xl bg-slate-100 p-2"
          >
            <h2 className="mb-2 px-1 text-sm font-semibold text-slate-600">
              {status.label} <span className="text-slate-400">{column.length}</span>
            </h2>
            <div className="space-y-2">
              {column.map((task) => (
                <TaskCard
                  key={task._id}
                  task={task}
                  members={members}
                  onOpen={onOpen}
                  draggable={canEdit}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
