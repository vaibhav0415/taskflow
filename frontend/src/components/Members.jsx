import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import api, { errorMessage } from "../utils/api.js";

export default function Members({ project, canManage, onChange }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("member");
  const [invites, setInvites] = useState([]);

  const loadInvites = useCallback(() => {
    if (!canManage) return;
    api
      .get(`/projects/${project._id}/invites`)
      .then(({ data }) => setInvites(data.invites))
      .catch((error) => toast.error(errorMessage(error)));
  }, [project._id, canManage]);

  useEffect(() => loadInvites(), [loadInvites]);

  const cancel = async (id) => {
    try {
      await api.delete(`/projects/${project._id}/invites/${id}`);
    } catch (error) {
      toast.error(errorMessage(error));
    }
    loadInvites();
  };

  const run = async (request) => {
    try {
      const { data } = await request;
      onChange(data.project);
      return true;
    } catch (error) {
      toast.error(errorMessage(error));
      return false;
    }
  };

  const invite = async (event) => {
    event.preventDefault();
    try {
      await api.post(`/projects/${project._id}/members`, { email, role });
      toast.success("Invite sent. They join after accepting it.");
      setEmail("");
      loadInvites();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <div className="max-w-xl space-y-3">
      {canManage && (
        <form onSubmit={invite} className="flex gap-2">
          <input className="field" type="email" required placeholder="Teammate's email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <select className="field w-32" aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="viewer">Viewer</option>
            <option value="member">Member</option>
            <option value="admin">Admin</option>
          </select>
          <button className="btn">Invite</button>
        </form>
      )}
      <ul className="divide-y divide-slate-200 rounded-xl bg-white shadow-sm">
        {project.members.map((m) => (
          <li key={m.user._id} className="flex items-center gap-2 p-3 text-sm">
            <span className="font-medium">{m.user.username}</span>
            <span className="text-slate-500">{m.user.email}</span>
            <span className="ml-auto capitalize text-slate-500">{m.role}</span>
            {canManage && m.role !== "owner" && (
              <button className="text-red-600 hover:underline" onClick={() => run(api.delete(`/projects/${project._id}/members/${m.user._id}`))}>
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
      {canManage && invites.length > 0 && (
        <ul className="divide-y divide-slate-200 rounded-xl bg-white shadow-sm">
          {invites.map((invite) => (
            <li key={invite._id} className="flex items-center gap-2 p-3 text-sm">
              <span className="text-slate-500">{invite.user?.email}</span>
              <span className="ml-auto text-amber-700">Invite pending</span>
              <button className="text-red-600 hover:underline" onClick={() => cancel(invite._id)}>Cancel</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
