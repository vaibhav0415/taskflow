import { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import api, { errorMessage } from "../utils/api.js";
import { useAuth } from "../context/auth.js";

export default function AuthPage({ mode }) {
  const signup = mode === "signup";
  const { setUser } = useAuth();
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post(`/auth/${mode}`, form);
      setUser(data.user);
    } catch (error) {
      toast.error(errorMessage(error));
      setBusy(false);
    }
  };

  const input = (name, type, label, extra) => (
    <label className="block text-sm font-medium">
      {label}
      <input
        className="field mt-1"
        type={type}
        required
        value={form[name]}
        onChange={(e) => setForm({ ...form, [name]: e.target.value })}
        {...extra}
      />
    </label>
  );

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-8 shadow">
        <div>
          <h1 className="text-2xl font-bold text-indigo-600">TaskFlow</h1>
          <p className="text-sm text-slate-500">{signup ? "Create your account" : "Welcome back"}</p>
        </div>
        {signup && input("username", "text", "Name", { minLength: 3 })}
        {input("email", "email", "Email")}
        {input("password", "password", "Password", signup ? { minLength: 8 } : {})}
        <button className="btn w-full" disabled={busy}>
          {signup ? "Sign up" : "Log in"}
        </button>
        <p className="text-center text-sm text-slate-500">
          {signup ? "Already have an account? " : "New here? "}
          <Link className="text-indigo-600 hover:underline" to={signup ? "/login" : "/signup"}>
            {signup ? "Log in" : "Sign up"}
          </Link>
        </p>
      </form>
    </main>
  );
}
