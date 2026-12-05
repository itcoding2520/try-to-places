import type { CSSProperties } from "react";

type RatingStarsProps = {
  rating: number;
  className?: string;
};

export default function RatingStars({ rating, className = "" }: RatingStarsProps) {
  const safeRating = Math.max(0, Math.min(5, rating));
  return (
    <span aria-label={`${safeRating.toFixed(1)} trên 5 sao`} className={`rating-stars ${className}`} role="img">
      {Array.from({ length: 5 }, (_, index) => {
        const fill = Math.max(0, Math.min(1, safeRating - index)) * 100;
        return <span aria-hidden="true" className="rating-star" key={index} style={{ "--star-fill": `${fill}%` } as CSSProperties & { "--star-fill": string }}>★</span>;
      })}
    </span>
  );
}
