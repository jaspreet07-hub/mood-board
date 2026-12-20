"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, getToken, setAuth } from "../lib/api";

export default function AuthForm({ mode }) {
  const reg = mode === "register";
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (getToken()) router.replace("/boards"); }, [router]);

  async function submit(e) {
    e.preventDefault();
    setErr("");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return setErr("Enter a valid email address.");
    if (password.length < 8) return setErr("Use a password with at least 8 characters.");
    setBusy(true);
    try {
      const d = await api(`/auth/${reg ? "register" : "login"}`, { method: "POST", body: { email, password } });
      setAuth(d.token, d.user.email);
      router.replace("/boards");
    } catch (e2) { setErr(e2.message); setBusy(false); }
  }

  return (
    <div className="authwrap">
      <h1 className="hero">{reg ? "Start your first board" : "Back to your boards"}</h1>
      <form className="stack" onSubmit={submit} noValidate>
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
          autoComplete={reg ? "new-password" : "current-password"} /></label>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn" disabled={busy}>{busy ? "Please wait…" : reg ? "Create account" : "Log in"}</button>
      </form>
      <p className="muted">{reg ? <>Have an account? <Link href="/login">Log in</Link></> : <>New here? <Link href="/register">Create an account</Link></>}</p>
    </div>
  );
}
