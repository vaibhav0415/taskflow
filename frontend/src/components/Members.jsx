import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import api, { errorMessage } from "../utils/api.js";

const STATUS_STYLE = {
  pending: "bg-amber-100 text-amber-800",
  accepted: "bg-emerald-100 text-emerald-800",
  declined: "bg-red-100 text-red-700",
  cancelled: "bg-slate-100 text-slate-600",
  removed: "bg-slate-100 text-slate-600",
};

// Typing just a name is enough for Gmail addresses.
const toEmail = (value) => (value.includes("@") ? value.trim() : `${value.trim()}@gmail.com`);

function Person({ user, detail, children }) {
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold uppercase text-white">
        {user?.username?.[0] ?? "?"}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{user?.username ?? "Deleted user"}</p>
        <p className="truncate text-xs text-slate-500">
          {user?.email}
          {detail && ` · ${detail}`}
        </p>
      </div>
      {children}
    </li>
  );
}

function Card({ title, count, children }) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <h3 className="flex justify-between border-b border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold">
        {title} <span className="font-normal text-slate-500">{count}</span>
      </h3>
      <ul className="divide-y divide-slate-100">{children}</ul>
    </section>
  );
}

export default function Members({ project, canManage, onChange }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("member");
  const [invites, setInvites] = useState([]);
  const [busy, setBusy] = useState(false);

  const loadInvites = useCallback(() => {
    if (!canManage) return;
    api
      .get(`/projects/${project._id}/invites`)
      .then(({ data }) => setInvites(data.invites))
      .catch((error) => toast.error(errorMessage(error)));
  }, [project._id, canManage]);

  // Also reloads when the project refreshes, so answers show up.
  useEffect(() => loadInvites(), [loadInvites, project]);

  const invite = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const address = toEmail(email);
    try {
      await api.post(`/projects/${project._id}/members`, { email: address, role });
      toast.success(`Invite sent to ${address}`);
      setEmail("");
      loadInvites();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (id) => {
    try {
      await api.delete(`/projects/${project._id}/invites/${id}`);
    } catch (error) {
      toast.error(errorMessage(error));
    }
    loadInvites();
  };

  const remove = async (userId) => {
    if (!window.confirm("Remove this member from the project?")) return;
    try {
      const { data } = await api.delete(`/projects/${project._id}/members/${userId}`);
      onChange(data.project);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <div className="max-w-2xl space-y-4">
      {canManage && (
        <form onSubmit={invite}>
          <div className="flex flex-wrap gap-2">
            <input
              className="field min-w-48 flex-1"
              required
              autoComplete="off"
              inputMode="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              list="email-suggestions"
              aria-label="Teammate's email"
              placeholder="Teammate's email or Gmail name"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <datalist id="email-suggestions">
              {email && !email.includes("@") && <option value={toEmail(email)} />}
            </datalist>
            <select className="field w-32" aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="viewer">Viewer</option>
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
            <button className="btn" disabled={busy}>Invite</button>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {email && !email.includes("@") ? `Will invite ${toEmail(email)}` : "Without @, @gmail.com is added."}
          </p>
        </form>
      )}

      <Card title="Members" count={project.members.length}>
        {project.members.map((m) => (
          <Person key={m.user._id} user={m.user}>
            <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs capitalize text-brand-700">{m.role}</span>
            {canManage && m.role !== "owner" && (
              <button className="text-xs text-red-600 hover:underline" onClick={() => remove(m.user._id)}>
                Remove
              </button>
            )}
          </Person>
        ))}
      </Card>

      {canManage && invites.length > 0 && (
        <Card title="Invite history" count={invites.length}>
          {invites.map((item) => {
            const status = item.status ?? "pending";
            const date = new Date(item.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
            return (
              <Person key={item._id} user={item.user} detail={`${item.role} · ${date}`}>
                <span className={`rounded-full px-2 py-0.5 text-xs capitalize ${STATUS_STYLE[status]}`}>{status}</span>
                {status === "pending" && (
                  <button className="text-xs text-red-600 hover:underline" onClick={() => cancel(item._id)}>
                    Cancel
                  </button>
                )}
              </Person>
            );
          })}
        </Card>
      )}
    </div>
  );
}
