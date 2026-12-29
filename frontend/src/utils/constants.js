export const STATUSES = [
  { id: "backlog", label: "Backlog", dot: "bg-slate-400" },
  { id: "todo", label: "To do", dot: "bg-sky-500" },
  { id: "in_progress", label: "In progress", dot: "bg-amber-500" },
  { id: "review", label: "Review", dot: "bg-violet-500" },
  { id: "done", label: "Done", dot: "bg-emerald-500" },
];

export const REPEATS = ["none", "daily", "weekly", "monthly"];

export const isDueToday = (task) =>
  task.status !== "done" && task.dueDate && new Date(task.dueDate).toDateString() === new Date().toDateString();

export const PRIORITIES = ["low", "medium", "high", "urgent"];

export const PRIORITY_STYLE = {
  low: "bg-slate-100 text-slate-600",
  medium: "bg-sky-100 text-sky-700",
  high: "bg-amber-100 text-amber-800",
  urgent: "bg-red-100 text-red-700",
};

export const isOverdue = (task) =>
  task.status !== "done" && task.dueDate && new Date(task.dueDate) < new Date();
