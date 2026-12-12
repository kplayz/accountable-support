export default function Stars({ rating }: { rating: number }) {
  return (
    <span className="stars" role="img" aria-label={`${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= rating ? "star on" : "star"} aria-hidden="true">
          ★
        </span>
      ))}
    </span>
  );
}
