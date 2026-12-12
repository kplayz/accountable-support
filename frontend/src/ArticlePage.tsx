import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { addArticle, getArticle, getArticles, saveArticle } from "./api";
import { PriorityPill, StatusPill } from "./Pills";
import { ticketNumber, timeAgo } from "./format";
import type { Article } from "./types";

/** Shows one article with the tickets it is linked to, edits it, or writes a new one (at /articles/new). */
export default function ArticlePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = id === undefined;
  const [article, setArticle] = useState<Article | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [editing, setEditing] = useState(isNew);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [flash, setFlash] = useState("");

  useEffect(() => {
    getArticles().then((r) => setCategories(r.categories)).catch(() => {});
  }, []);

  useEffect(() => {
    if (isNew) return;
    setArticle(null);
    setEditing(false);
    getArticle(id).then(setArticle).catch((e: Error) => setError(e.message));
  }, [id, isNew]);

  function startEdit() {
    if (!article) return;
    setTitle(article.title);
    setCategory(article.category);
    setBody(article.body);
    setError("");
    setFlash("");
    setEditing(true);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setError("Add a title.");
    if (!category.trim()) return setError("Add a category.");
    if (!body.trim()) return setError("Write the article text.");
    setSaving(true);
    setError("");
    try {
      const input = { title, category, body };
      if (isNew) {
        const created = await addArticle(input);
        navigate(`/articles/${created.id}`);
      } else {
        setArticle(await saveArticle(Number(id), input));
        setEditing(false);
        setFlash("Article saved.");
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (!isNew && !article && error) {
    return (
      <>
        <p className="error" role="alert">{error}</p>
        <Link to="/articles">Back to the knowledge base</Link>
      </>
    );
  }
  if (!isNew && !article) return <p className="muted">Loading</p>;

  if (editing) {
    return (
      <>
        <header className="page-header">
          <h1>{isNew ? "New article" : "Edit article"}</h1>
        </header>
        <form className="panel article-form" onSubmit={submit}>
          <label>
            Title
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
          </label>
          <label>
            Category
            <input value={category} onChange={(e) => setCategory(e.target.value)} list="article-categories" maxLength={80} />
            <datalist id="article-categories">
              {categories.map((c) => <option key={c} value={c} />)}
            </datalist>
          </label>
          <label>
            Text
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={14} />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="actions">
            <button
              type="button" className="btn secondary"
              onClick={() => (isNew ? navigate("/articles") : setEditing(false))}
            >Cancel</button>
            <button type="submit" className="btn primary" disabled={saving}>
              {isNew ? "Add article" : "Save article"}
            </button>
          </div>
        </form>
      </>
    );
  }

  if (!article) return null;
  return (
    <>
      <p className="muted"><Link to="/articles">Knowledge base</Link></p>
      <header className="page-header">
        <div>
          <h1>{article.title}</h1>
          <p className="muted">
            <span className="pill category">{article.category}</span> Updated {timeAgo(article.updated_at)}
          </p>
        </div>
        <button type="button" className="btn secondary" onClick={startEdit}>Edit</button>
      </header>
      {flash && <p className="flash" role="status">{flash}</p>}
      <section className="panel">
        <div className="article-body">{article.body}</div>
      </section>
      <section className="panel linked-tickets">
        <h2>Linked tickets</h2>
        {article.tickets.length === 0 ? (
          <p className="muted">No tickets use this article yet.</p>
        ) : (
          <ul className="plain-list">
            {article.tickets.map((t) => (
              <li key={t.number}>
                <span className="mono">{ticketNumber(t.number)}</span>
                <span>{t.subject}</span>
                <span className="muted">{t.organization}</span>
                <StatusPill status={t.status} />
                <PriorityPill priority={t.priority} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
