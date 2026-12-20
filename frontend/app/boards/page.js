"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, useRequireAuth, imgSrc } from "../../lib/api";

export default function Boards() {
  const ok = useRequireAuth();
  const [boards, setBoards] = useState(null);
  const [err, setErr] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [formErr, setFormErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (ok) api("/boards").then(setBoards).catch((e) => setErr(e.message)); }, [ok]);

  async function create(e) {
    e.preventDefault();
    setFormErr("");
    if (!title.trim()) return setFormErr("Give the board a title.");
    if (title.length > 100) return setFormErr("Titles can be up to 100 characters.");
    setBusy(true);
    try {
      const b = await api("/boards", { method: "POST", body: { title, description } });
      setBoards((prev) => [{ ...b, pin_count: 0, cover: null }, ...(prev || [])]);
      setTitle(""); setDescription("");
    } catch (e2) { setFormErr(e2.message); }
    setBusy(false);
  }

  async function remove(b) {
    if (!window.confirm(`Delete “${b.title}” and its ${b.pin_count} pins?`)) return;
    try { await api(`/boards/${b.id}`, { method: "DELETE" }); setBoards((prev) => prev.filter((x) => x.id !== b.id)); }
    catch (e) { setErr(e.message); }
  }

  if (!ok) return null;
  return (
    <>
      <h1 className="hero">Your boards</h1>
      <form className="row" onSubmit={create} noValidate>
        <input placeholder="New board title" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Board title" />
        <input placeholder="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} aria-label="Board description" />
        <button className="btn" disabled={busy}>{busy ? "Creating…" : "Create board"}</button>
      </form>
      {formErr && <p className="error" role="alert">{formErr}</p>}
      {err && <p className="error" role="alert">{err}</p>}
      {!boards && !err && <p className="muted">Loading boards…</p>}
      {boards && boards.length === 0 && <p className="muted empty">No boards yet. Create one above, then save artworks to it from Search.</p>}
      <div className="boards">
        {boards?.map((b) => (
          <div key={b.id} className="board">
            <Link href={`/boards/${b.id}`} className="cover">
              {b.cover ? <img src={b.cover} alt="" referrerPolicy="no-referrer"/> : <span className="muted">Empty</span>}
            </Link>
            <div className="meta">
              <Link href={`/boards/${b.id}`}><strong>{b.title}</strong></Link>
              <span className="muted">{b.pin_count} {b.pin_count === 1 ? "pin" : "pins"}</span>
              <button className="linkbtn danger" onClick={() => remove(b)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
