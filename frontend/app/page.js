"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getToken } from "../lib/api";

export default function Home() {
  const router = useRouter();
  useEffect(() => { router.replace(getToken() ? "/boards" : "/login"); }, [router]);
  return <p className="muted">Loading…</p>;
}
