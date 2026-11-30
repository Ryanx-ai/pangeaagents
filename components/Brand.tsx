import Link from "next/link";
export default function Brand() {
  return (
    <Link className="brand" href="/" aria-label="Pangea home">
      <span className="brand-icon" aria-hidden="true">
        P
      </span>
      <span>
        pangea<span className="brand-period">.</span>
      </span>
    </Link>
  );
}
