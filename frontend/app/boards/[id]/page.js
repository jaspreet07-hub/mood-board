"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, useRequireAuth, imgSrc } from "../../../lib/api";

function Pin({ pin, onChange, onRemove }) {
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState(pin.note);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    if (note.length > 500) return setErr("Notes can be up to 500 characters.");
    setBusy(true); setErr("");
    try { onChange(await api(`/pins/${pin.id}`, { method: "PATCH", body: { note } })); setEditing(false); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  }
  async function remove() {
    setBusy(true); setErr("");
    try { await api(`/pins/${pin.id}`, { method: "DELETE" }); onRemove(pin.id); }
    catch (e) { setErr(e.message); setBusy(false); }
  }

  return (
    <figure className="pin">
      {pin.image_url ? <img src={pin.image_url} alt={pin.title} loading="lazy" referrerPolicy="no-referrer" /> : <div className="noimg">No image available</div>}
      <figcaption>
        <strong>{pin.title}</strong>
        {pin.artist && <span className="muted">{pin.artist}</span>}
        {editing ? (
          <>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} aria-label="Note" />
            <div className="actions">
              <button className="btn small" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save note"}</button>
              <button className="linkbtn" onClick={() => { setEditing(false); setNote(pin.note); setErr(""); }}>Cancel</button>
            </div>
          </>
        ) : (
          <>
            {pin.note && <p className="note">{pin.note}</p>}
            <div className="actions">
              <button className="linkbtn" onClick={() => setEditing(true)}>{pin.note ? "Edit note" : "Add note"}</button>
              <button className="linkbtn danger" onClick={remove} disabled={busy}>Remove</button>
            </div>
          </>
        )}
        {err && <p className="error" role="alert">{err}</p>}
      </figcaption>
    </figure>
  );
}

export default function BoardDetail() {
  const { id } = useParams();
  const router = useRouter();
  const ok = useRequireAuth();
  const [board, setBoard] = useState(null);
  const [err, setErr] = useState("");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ title: "", description: "" });
  const [formErr, setFormErr] = useState("");

  useEffect(() => { if (ok) api(`/boards/${id}`).then(setBoard).catch((e) => setErr(e.message)); }, [ok, id]);

  async function saveBoard(e) {
    e.preventDefault();
    if (!form.title.trim()) return setFormErr("Give the board a title.");
    try {
      const b = await api(`/boards/${id}`, { method: "PUT", body: form });
      setBoard((prev) => ({ ...prev, ...b })); setEditing(false); setFormErr("");
    } catch (e2) { setFormErr(e2.message); }
  }
  async function removeBoard() {
    if (!window.confirm(`Delete “${board.title}” and all its pins?`)) return;
    try { await api(`/boards/${id}`, { method: "DELETE" }); router.replace("/boards"); } catch (e) { setErr(e.message); }
  }

  if (!ok) return null;
  if (err) return <><p className="error" role="alert">{err}</p><Link href="/boards">Back to boards</Link></>;
  if (!board) return <p className="muted">Loading board…</p>;
  return (
    <>
      <Link href="/boards" className="muted">‹ All boards</Link>
      {editing ? (
        <form className="row" onSubmit={saveBoard} noValidate>
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} aria-label="Title" />
          <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} aria-label="Description" />
          <button className="btn">Save board</button>
          <button type="button" className="linkbtn" onClick={() => setEditing(false)}>Cancel</button>
        </form>
      ) : (
        <div className="head">
          <div><h1 className="hero">{board.title}</h1>{board.description && <p className="muted">{board.description}</p>}</div>
          <div className="actions">
            <Link className="btn" href="/search">Find artworks</Link>
            <button className="linkbtn" onClick={() => { setForm({ title: board.title, description: board.description }); setEditing(true); }}>Edit board</button>
            <button className="linkbtn danger" onClick={removeBoard}>Delete board</button>
          </div>
        </div>
      )}
      {formErr && <p className="error" role="alert">{formErr}</p>}
      {board.pins.length === 0 && <p className="muted empty">This board is empty. <Link href="/search">Search the collection</Link> and save something to it.</p>}
      <div className="masonry">
        {board.pins.map((p) => (
          <Pin key={p.id} pin={p}
            onChange={(u) => setBoard((b) => ({ ...b, pins: b.pins.map((x) => (x.id === u.id ? u : x)) }))}
            onRemove={(pid) => setBoard((b) => ({ ...b, pins: b.pins.filter((x) => x.id !== pid) }))} />
        ))}
      </div>
    </>
  );
}
