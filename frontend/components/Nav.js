"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getEmail, getToken, logout } from "../lib/api";

export default function Nav() {
  const path = usePathname();
  const router = useRouter();
  const [email, setEmail] = useState(null);
  useEffect(() => setEmail(getToken() ? getEmail() : null), [path]);

  return (
    <header className="nav">
      <Link href={email ? "/boards" : "/login"} className="brand">Mood Board</Link>
      {email ? (
        <nav>
          <Link href="/boards">Boards</Link>
          <Link href="/search">Search</Link>
          <span className="who">{email}</span>
          <button className="linkbtn" onClick={() => { logout(); setEmail(null); router.push("/login"); }}>Log out</button>
        </nav>
      ) : (
        <nav><Link href="/login">Log in</Link><Link href="/register">Register</Link></nav>
      )}
    </header>
  );
}
