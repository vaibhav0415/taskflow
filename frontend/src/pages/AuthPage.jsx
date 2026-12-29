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
  const [verifying, setVerifying] = useState(false);
  const [code, setCode] = useState("");
  // Proves this browser started the signup; kept so Back can return to the code step.
  const [pending, setPending] = useState(null);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const { data } = verifying
        ? await api.post("/auth/verify", { email: pending.email, code, token: pending.token })
        : await api.post(`/auth/${mode}`, form);
      if (data.verify) {
        setPending({ email: form.email, token: data.token });
        setCode("");
        setVerifying(true);
        setBusy(false);
      } else {
        setUser(data.user);
      }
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
          <h1 className="text-2xl font-bold text-brand-600">TaskFlow</h1>
          <p className="text-sm text-slate-500">{signup ? "Create your account" : "Welcome back"}</p>
        </div>
        {verifying ? (
          <>
            <label className="block text-sm font-medium">
              Enter the 6 digit code sent to {pending.email}
              <input
                className="field mt-1 text-center text-lg tracking-widest"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
            <button className="btn w-full" disabled={busy}>Verify</button>
            <button type="button" className="btn-ghost w-full" onClick={() => setVerifying(false)}>
              Back (to change email or resend)
            </button>
          </>
        ) : (
          <>
            {signup && input("username", "text", "Name", { minLength: 3 })}
            {input("email", "email", "Email")}
            {input("password", "password", "Password", signup ? { minLength: 8 } : {})}
            <button className="btn w-full" disabled={busy}>
              {signup ? "Sign up" : "Log in"}
            </button>
            {pending && (
              <button type="button" className="btn-ghost w-full" onClick={() => setVerifying(true)}>
                I already have a code
              </button>
            )}
          </>
        )}
        <p className="text-center text-sm text-slate-500">
          {signup ? "Already have an account? " : "New here? "}
          <Link className="text-brand-600 hover:underline" to={signup ? "/login" : "/signup"}>
            {signup ? "Log in" : "Sign up"}
          </Link>
        </p>
      </form>
    </main>
  );
}
