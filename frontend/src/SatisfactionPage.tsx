import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { getSatisfaction, submitRating } from "./api";
import { ticketNumber } from "./format";
import Stars from "./Stars";
import type { SatisfactionPageData } from "./types";

const LABELS = ["Very poor", "Poor", "Okay", "Good", "Excellent"];

export default function SatisfactionPage() {
  const { number = "" } = useParams();
  const [data, setData] = useState<SatisfactionPageData | null>(null);
  const [error, setError] = useState("");
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getSatisfaction(number)
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, [number]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    if (rating < 1) {
      setError("Choose a rating from 1 to 5.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      setData(await submitRating(data.number, rating, comment));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  let body;
  if (!data) {
    body = error ? <p role="alert" className="error">{error}</p> : <p className="muted">Loading</p>;
  } else if (data.satisfaction) {
    body = (
      <div>
        <h1>Thank you for your feedback</h1>
        <p className="muted">
          Your answer for ticket {ticketNumber(data.number)}, {data.subject}.
        </p>
        <Stars rating={data.satisfaction.rating} />
        {data.satisfaction.comment && <p className="rating-quote">{data.satisfaction.comment}</p>}
      </div>
    );
  } else if (data.status !== "Solved") {
    body = (
      <div>
        <h1>This ticket is not solved yet</h1>
        <p className="muted">You can rate our answer once ticket {ticketNumber(data.number)} has been solved.</p>
      </div>
    );
  } else {
    body = (
      <form onSubmit={submit}>
        <h1>How did we do?</h1>
        <p className="muted">
          Ticket {ticketNumber(data.number)}, {data.subject}. Hello {data.contact.name.split(" ")[0]}, please rate the
          answer you got from the {data.organization.name} support team.
        </p>
        <fieldset className="rating-choice">
          <legend>Your rating</legend>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className={rating === n ? "rating-option chosen" : "rating-option"}>
              <input
                type="radio"
                name="rating"
                value={n}
                checked={rating === n}
                onChange={() => setRating(n)}
              />
              <span className="rating-number">{n}</span>
              <span className="rating-label">{LABELS[n - 1]}</span>
            </label>
          ))}
        </fieldset>
        <label className="field">
          Comment (optional)
          <textarea rows={4} value={comment} maxLength={2000} onChange={(e) => setComment(e.target.value)} />
        </label>
        {error && <p role="alert" className="error">{error}</p>}
        <button className="btn primary" type="submit" disabled={busy}>
          Send rating
        </button>
      </form>
    );
  }

  return (
    <div className="satisfaction-shell">
      <div className="brand satisfaction-brand">
        <span className="brand-mark" aria-hidden="true" />
        <div>
          <div className="brand-name">Accountable</div>
          <div className="brand-product">Support</div>
        </div>
      </div>
      <div className="panel satisfaction-panel">{body}</div>
    </div>
  );
}
