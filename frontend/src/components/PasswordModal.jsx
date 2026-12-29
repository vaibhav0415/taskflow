import { useState } from "react";
import toast from "react-hot-toast";
import api, { errorMessage } from "../utils/api.js";

export default function PasswordModal({ onClose }) {
  const [form, setForm] = useState({ currentPassword: "", newPassword: "" });
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.post("/auth/password", form);
      toast.success("Password changed");
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
      setBusy(false);
    }
  };

  const input = (name, label, extra) => (
    <label className="block text-sm font-medium">
      {label}
      <input
        className="field mt-1"
        type="password"
        required
        value={form[name]}
        onChange={(e) => setForm({ ...form, [name]: e.target.value })}
        {...extra}
      />
    </label>
  );

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-slate-900/40 p-4" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="w-full max-w-sm space-y-3 rounded-xl bg-white p-5 shadow-xl">
        <h2 className="text-lg font-semibold">Change password</h2>
        {input("currentPassword", "Current password", { autoComplete: "current-password" })}
        {input("newPassword", "New password", { minLength: 8, autoComplete: "new-password" })}
        <div className="flex gap-2">
          <button className="btn" disabled={busy}>Save</button>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </div>
  );
}
