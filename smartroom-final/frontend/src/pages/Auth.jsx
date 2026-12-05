import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import api, { errMsg } from "../api";

export default function Auth({ mode }) {
  const signup = mode === "signup";
  const nav = useNavigate();
  const [f, setF] = useState({ name: "", email: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (localStorage.getItem("token")) return <Navigate to="/dashboard" replace />;

  const change = (e) => setF({ ...f, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (signup) {
      if (f.password.length < 6) return setError("Password must be at least 6 characters");
      if (f.password !== f.confirm) return setError("Passwords do not match");
    }
    setBusy(true);
    try {
      const body = signup ? { name: f.name, email: f.email, password: f.password } : { email: f.email, password: f.password };
      const { data } = await api.post(signup ? "/auth/register" : "/auth/login", body);
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      nav("/dashboard");
    } catch (err) {
      setError(errMsg(err));
    }
    setBusy(false);
  };

  return (
    <div className="auth">
      <section className="auth-side">
        <div className="keytag big" aria-hidden="true">
          <span className="hole" />
          <b>204</b>
          <small>Room</small>
        </div>
        <h1>Split the bills, not the friendship.</h1>
        <p>Add what you paid, see who owes whom, and settle up in one tap.</p>
      </section>

      <form className="auth-form" onSubmit={submit}>
        <h2>{signup ? "Create your account" : "Welcome back"}</h2>
        <p className="muted">{signup ? "One account works for every room you join." : "Login to see your rooms."}</p>

        {signup && (
          <label>Full name
            <input name="name" autoComplete="name" value={f.name} onChange={change} required minLength={2} />
          </label>
        )}
        <label>Email
          <input name="email" type="email" autoComplete="email" value={f.email} onChange={change} required />
        </label>
        <label>Password
          <input name="password" type="password" autoComplete={signup ? "new-password" : "current-password"} value={f.password} onChange={change} required />
        </label>
        {signup && (
          <label>Confirm password
            <input name="confirm" type="password" autoComplete="new-password" value={f.confirm} onChange={change} required />
          </label>
        )}

        {error && <div className="err" role="alert">{error}</div>}

        <button className="btn" disabled={busy}>{busy ? "Please wait" : signup ? "Create account" : "Login"}</button>

        <p className="switch">
          {signup ? "Already have an account? " : "New here? "}
          <Link to={signup ? "/login" : "/signup"}>{signup ? "Login" : "Create an account"}</Link>
        </p>
      </form>
    </div>
  );
}
