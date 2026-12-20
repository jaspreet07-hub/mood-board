"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, useRequireAuth, imgSrc } from "../../lib/api";

export default function Search() {
  const ok = useRequireAuth();
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [boards, setBoards] = useState([]);
  const [boardId, setBoardId] = useState("");
  const [status, setStatus] = useState({});

  useEffect(() => {
    if (ok) api("/boards").then((b) => { setBoards(b); if (b[0]) setBoardId(String(b[0].id)); }).catch((e) => setErr(e.message));
  }, [ok]);

  async function run(term, page) {
    setLoading(true); setErr("");
    try { setData(await api(`/search?q=${encodeURIComponent(term)}&page=${page}`)); }
    catch (e) { setErr(e.message); setData(null); }
    setLoading(false);
  }
  function submit(e) {
    e.preventDefault();
    if (!q.trim()) return setErr("Type something to search, like “cats” or “Monet”.");
    setQuery(q.trim()); run(q.trim(), 1);
  }
  async function save(a) {
    setStatus((s) => ({ ...s, [a.external_id]: "saving" }));
    try {
      await api(`/boards/${boardId}/pins`, { method: "POST", body: { external_id: a.external_id, title: a.title, artist: a.artist, image_url: a.image_url } });
      setStatus((s) => ({ ...s, [a.external_id]: "saved" }));
    } catch (e) { setStatus((s) => ({ ...s, [a.external_id]: { error: e.message } })); }
  }

  if (!ok) return null;
  return (
    <>
      <h1 className="hero">Search the Art Institute of Chicago</h1>
      <form className="row" onSubmit={submit} noValidate>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Try “cats”, “Monet”, “blue”" aria-label="Search artworks" />
        <button className="btn" disabled={loading}>{loading ? "Searching…" : "Search"}</button>
      </form>
      {boards.length > 0 ? (
        <label className="inline">Save to
          <select value={boardId} onChange={(e) => { setBoardId(e.target.value); setStatus({}); }}>
            {boards.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
          </select>
        </label>
      ) : <p className="muted">You need a board before you can save anything. <Link href="/boards">Create one</Link>.</p>}
      {err && <p className="error" role="alert">{err}</p>}
      {loading && <p className="muted">Searching the collection…</p>}
      {data && data.results.length === 0 && <p className="muted empty">No artworks match “{query}”. Try a broader word.</p>}
      <div className="masonry">
        {data?.results.map((a) => {
          const s = status[a.external_id];
          return (
            <figure className="pin" key={a.external_id}>
              {a.image_url ? <img src={imgSrc(a.image_url)} alt={a.title} loading="lazy" /> : <div className="noimg">No image available</div>}
              <figcaption>
                <strong>{a.title}</strong>
                {a.artist && <span className="muted">{a.artist}</span>}
                <div className="actions">
                  <button className="btn small" disabled={!boardId || s === "saving" || s === "saved"} onClick={() => save(a)}>
                    {s === "saving" ? "Saving…" : s === "saved" ? "Saved" : "Save to board"}
                  </button>
                </div>
                {s?.error && <p className="error" role="alert">{s.error}</p>}
              </figcaption>
            </figure>
          );
        })}
      </div>
      {data && data.total_pages > 1 && (
        <div className="pager">
          <button className="btn small" disabled={loading || data.page <= 1} onClick={() => run(query, data.page - 1)}>Previous</button>
          <span className="muted">Page {data.page} of {data.total_pages}</span>
          <button className="btn small" disabled={loading || data.page >= data.total_pages} onClick={() => run(query, data.page + 1)}>Next</button>
        </div>
      )}
    </>
  );
}
