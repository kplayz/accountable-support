import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getArticles, getTicketArticles, linkArticle, unlinkArticle } from "./api";
import type { ArticleSummary } from "./types";

/**
 * Articles linked to one ticket, with a search to link more.
 * Meant for the ticket page: <TicketArticles ticketNumber={ticket.number} />.
 */
export default function TicketArticles({ ticketNumber }: { ticketNumber: number }) {
  const [linked, setLinked] = useState<ArticleSummary[]>([]);
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<ArticleSummary[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getTicketArticles(ticketNumber).then((r) => setLinked(r.articles)).catch((e: Error) => setError(e.message));
  }, [ticketNumber]);

  useEffect(() => {
    if (!searching) return;
    const controller = new AbortController();
    const t = setTimeout(() => {
      getArticles(term, "", controller.signal)
        .then((r) => setResults(r.articles))
        .catch((e: Error) => e.name !== "AbortError" && setError(e.message));
    }, 200);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [term, searching]);

  async function change(action: Promise<{ articles: ArticleSummary[] }>) {
    try {
      setLinked((await action).articles);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const linkedIds = new Set(linked.map((a) => a.id));
  const available = results.filter((a) => !linkedIds.has(a.id));

  return (
    <section className="panel ticket-articles" aria-label="Knowledge base articles">
      <h2>Articles</h2>
      {linked.length === 0 ? (
        <p className="muted">No articles linked yet.</p>
      ) : (
        <ul className="plain-list">
          {linked.map((a) => (
            <li key={a.id}>
              <Link to={`/articles/${a.id}`}>{a.title}</Link>
              <span className="pill category">{a.category}</span>
              <button
                type="button" className="btn link"
                aria-label={`Unlink ${a.title}`}
                onClick={() => change(unlinkArticle(ticketNumber, a.id))}
              >Unlink</button>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {searching ? (
        <div>
          <input
            type="search" placeholder="Search articles to link" aria-label="Search articles to link"
            value={term} onChange={(e) => setTerm(e.target.value)} autoFocus
          />
          <ul className="plain-list">
            {available.slice(0, 8).map((a) => (
              <li key={a.id}>
                <span>{a.title}</span>
                <span className="pill category">{a.category}</span>
                <button
                  type="button" className="btn secondary"
                  aria-label={`Link ${a.title}`}
                  onClick={() => change(linkArticle(ticketNumber, a.id))}
                >Link</button>
              </li>
            ))}
          </ul>
          {available.length === 0 && <p className="muted">No other articles match.</p>}
          <button type="button" className="btn link" onClick={() => { setSearching(false); setTerm(""); }}>Done</button>
        </div>
      ) : (
        <button type="button" className="btn secondary" onClick={() => setSearching(true)}>Link an article</button>
      )}
    </section>
  );
}
