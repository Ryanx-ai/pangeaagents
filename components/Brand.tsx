import Link from "next/link";
export default function Brand() {
  return (
    <Link className="brand" href="/" aria-label="Pangea home">
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
        <path
          d="M2 2h10v10H2zm14 0h10v10H16zM2 16h10v10H2zm14 0h10v4H16zm0 6h4v4h-4z"
          fill="currentColor"
        />
      </svg>
      <span>
        pangea<span className="brand-period">.</span>
      </span>
    </Link>
  );
}
