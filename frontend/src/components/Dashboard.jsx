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
          <span className="w-24 text-slate-500">{row.label}</span>
          <div className="h-3 flex-1 rounded bg-slate-100">
            <div className={`h-3 rounded ${row.color ?? "bg-brand-500"}`} style={{ width: `${(row.value / max) * 100}%` }} />
          </div>
          <span className="w-6 text-right">{row.value}</span>
        </div>
      ))}
    </section>
  );
}

function DailyColumns({ days }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const format = (day) =>
    new Date(day).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

  return (
    <section className="rounded-xl bg-white p-4 shadow-sm">
      <h2 className="mb-3 flex justify-between text-sm font-semibold">
        Completed in the last 14 days <span className="font-normal text-slate-500">{total} total</span>
      </h2>
      <div className="flex h-40 items-end gap-1">
        {days.map((d) => (
          <div key={d.day} title={`${format(d.day)}: ${d.count}`} className="flex h-full flex-1 flex-col justify-end text-center text-xs">
            {d.count > 0 && <span>{d.count}</span>}
            <div
              className={`rounded-t ${d.count ? "bg-brand-500" : "bg-slate-200"}`}
              style={{ height: d.count ? `${(d.count / max) * 80}%` : "2px" }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-slate-500">
        <span>{format(days[0].day)}</span>
        <span>{format(days.at(-1).day)}</span>
      </div>
    </section>
  );
}

export default function Dashboard({ projectId, tasks }) {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get(`/projects/${projectId}/tasks/stats`, {
        params: { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone },
      })
      .then(({ data }) => {
        setStats(data.stats);
        setError("");
      })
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
        <Bars title="By status" rows={STATUSES.map((s) => ({ label: s.label, color: s.dot, value: stats.byStatus[s.id] }))} />
        <Bars title="By priority" rows={PRIORITIES.map((p) => ({ label: p[0].toUpperCase() + p.slice(1), value: stats.byPriority[p] }))} />
      </div>
      <DailyColumns days={stats.completedPerDay} />
    </div>
  );
}
