import { useEffect, useState } from "react";
import api, { errorMessage } from "../utils/api.js";
import { PRIORITIES, STATUSES } from "../utils/constants.js";

function Bars({ title, rows }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section className="rounded-xl bg-white p-4 shadow-sm">
      <h2 className="mb-3 text-sm font-semibold">{title}</h2>
      {rows.map((row) => (
        <div key={row.label} className="mb-1 flex items-center gap-2 text-xs">
          <span className="w-24 capitalize text-slate-500">{row.label}</span>
          <div className="h-3 flex-1 rounded bg-slate-100">
            <div className="h-3 rounded bg-indigo-500" style={{ width: `${(row.value / max) * 100}%` }} />
          </div>
          <span className="w-6 text-right">{row.value}</span>
        </div>
      ))}
    </section>
  );
}

export default function Dashboard({ projectId, tasks }) {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get(`/projects/${projectId}/tasks/stats`)
      .then(({ data }) => setStats(data.stats))
      .catch((e) => setError(errorMessage(e)));
  }, [projectId, tasks]);

  if (error) return <p className="text-red-600">{error}</p>;
  if (!stats) return <p className="text-slate-500">Loading…</p>;

  const progress = stats.total ? Math.round((stats.done / stats.total) * 100) : 0;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["Total tasks", stats.total],
          ["Completed", stats.done],
          ["Overdue", stats.overdue],
          ["Progress", `${progress}%`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl bg-white p-4 shadow-sm">
            <p className="text-xs text-slate-500">{label}</p>
            <p className="text-2xl font-bold">{value}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Bars title="By status" rows={STATUSES.map((s) => ({ label: s.label, value: stats.byStatus[s.id] }))} />
        <Bars title="By priority" rows={PRIORITIES.map((p) => ({ label: p, value: stats.byPriority[p] }))} />
      </div>
      <Bars
        title="Completed in the last 14 days"
        rows={stats.completedPerDay.map((d) => ({ label: d.day.slice(5), value: d.count }))}
      />
    </div>
  );
}
