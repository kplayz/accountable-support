import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getArticles } from "./api";
import { timeAgo } from "./format";
import type { ArticleSummary } from "./types";

export default function ArticlesPage() {
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [category, setCategory] = useState("");
  const [articles, setArticles] = useState<ArticleSummary[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setTerm(search), 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    getArticles(term, category, controller.signal)
      .then((r) => {
        setArticles(r.articles);
        // Keep the full list of categories when a category is chosen.
        if (!category) setCategories(r.categories);
        setError("");
        setLoading(false);
      })
      .catch((e: Error) => {
        if (e.name === "AbortError") return;
        setError(e.message);
        setLoading(false);
      });
    return () => controller.abort();
  }, [term, category]);

  const filtered = Boolean(term || category);

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Knowledge base</h1>
          <p className="muted">
            {loading && !articles.length ? "Loading" : `${articles.length} ${articles.length === 1 ? "article" : "articles"}`}
            {filtered ? " match your search" : ""}
          </p>
        </div>
        <Link to="/articles/new" className="btn primary">New article</Link>
      </header>

      <section className="panel">
        <div className="toolbar">
          <input
            type="search"
            className="search"
            placeholder="Search titles and text"
            aria-label="Search articles"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          {filtered && (
            <button type="button" className="btn link" onClick={() => { setSearch(""); setTerm(""); setCategory(""); }}>
              Clear search
            </button>
          )}
        </div>

        {error && <p className="error" role="alert">{error}</p>}

        {!error && !loading && articles.length === 0 ? (
          <p className="empty">No articles match. Try a different search, or write a new article.</p>
        ) : (
          <ul className="article-list">
            {articles.map((a) => (
              <li key={a.id}>
                <Link to={`/articles/${a.id}`} className="article-row">
                  <span className="article-title">{a.title}</span>
                  <span className="article-excerpt">{a.excerpt}</span>
                  <span className="article-meta">
                    <span className="pill category">{a.category}</span>
                    <span className="muted">Updated {timeAgo(a.updated_at)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
