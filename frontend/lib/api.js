"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const ls = (fn) => { try { return fn(window.localStorage); } catch { return null; } };

// Art Institute images can't be embedded cross-origin, so route them through our backend.
export function imgSrc(url) {
  const m = url && url.match(/\/iiif\/2\/([0-9a-f-]{36})\//);
  return m ? `${BASE}/img/${m[1]}` : url;
}

export const getToken = () => (typeof window === "undefined" ? null : ls((s) => s.getItem("token")));
export const getEmail = () => ls((s) => s.getItem("email"));
export const setAuth = (token, email) => ls((s) => { s.setItem("token", token); s.setItem("email", email); });
export const logout = () => ls((s) => { s.removeItem("token"); s.removeItem("email"); });

export async function api(path, { method = "GET", body } = {}) {
  const token = getToken();
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Can't reach the server. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) { logout(); window.location.href = "/login"; }
    throw new Error(data.error || `Something went wrong (${res.status}).`);
  }
  return data;
}

// Redirects to /login when signed out; returns true once the page may render.
export function useRequireAuth() {
  const router = useRouter();
  const [ok, setOk] = useState(false);
  useEffect(() => { if (getToken()) setOk(true); else router.replace("/login"); }, [router]);
  return ok;
}
