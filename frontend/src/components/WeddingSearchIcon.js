function WeddingSearchIcon({ name, size = 26 }) {
  const icons = {
    venues: (
      <>
        <path d="M3 21h18" />
        <path d="M5 21V10l7-7 7 7v11" />
        <path d="M9 21v-6a3 3 0 0 1 6 0v6" />
        <path d="M3 12l9-9 9 9" />
      </>
    ),
    photography: (
      <>
        <path d="M3 7h4l2-3h6l2 3h4v14H3z" />
        <circle cx="12" cy="13" r="4" />
        <path d="M18 10h1" />
      </>
    ),
    decoration: (
      <>
        <path d="M12 22V12" />
        <path d="M12 18c-5 0-8-3-8-7 5 0 8 3 8 7z" />
        <path d="M12 20c5 0 8-3 8-7-5 0-8 3-8 7z" />
        <path d="M12 12c-6-2-6-8-2-9l2 3 2-3c4 1 4 7-2 9z" />
      </>
    ),
    catering: (
      <>
        <path d="M3 18h18" />
        <path d="M5 15a7 7 0 0 1 14 0z" />
        <path d="M12 5V3" />
        <path d="M10 3h4" />
        <path d="M2 21h20" />
      </>
    ),
    planning: (
      <>
        <rect x="5" y="4" width="14" height="17" rx="2" />
        <rect x="9" y="2" width="6" height="4" rx="1" />
        <path d="m8 11 2 2 4-4" />
        <path d="M8 17h8" />
      </>
    ),
    entertainment: (
      <>
        <path d="M9 18V5l12-3v13" />
        <ellipse cx="6" cy="18" rx="3" ry="2.5" />
        <ellipse cx="18" cy="15" rx="3" ry="2.5" />
        <path d="M9 9l12-3" />
      </>
    ),
    location: (
      <>
        <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0z" />
        <circle cx="12" cy="10" r="3" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M7 3v4M17 3v4M3 10h18" />
        <path d="M8 14h2M14 14h2M8 17h2" />
      </>
    ),
    guests: (
      <>
        <circle cx="9" cy="7" r="3" />
        <path d="M3 21v-3a6 6 0 0 1 12 0v3" />
        <path d="M16 4a3 3 0 0 1 0 6" />
        <path d="M18 14a5 5 0 0 1 3 5v2" />
      </>
    ),
    budget: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <circle cx="12" cy="12" r="3" />
        <path d="M6 9v6M18 9v6" />
      </>
    ),
    filters: (
      <>
        <path d="M3 6h18M3 12h18M3 18h18" />
        <circle cx="8" cy="6" r="2" fill="currentColor" />
        <circle cx="16" cy="12" r="2" fill="currentColor" />
        <circle cx="10" cy="18" r="2" fill="currentColor" />
      </>
    ),
    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 5 5" />
      </>
    ),
    arrow: (
      <>
        <path d="M4 12h16" />
        <path d="m14 6 6 6-6 6" />
      </>
    ),
    chevron: (
      <path d="m6 9 6 6 6-6" />
    ),
    gardens: (
      <>
        <path d="M12 22V9" />
        <path d="M12 17C4 17 3 11 3 7c6 0 9 4 9 10z" />
        <path d="M12 13c0-6 4-10 9-10 0 6-3 10-9 10z" />
      </>
    ),
    ballrooms: (
      <>
        <path d="M12 2v4" />
        <path d="M4 6h16" />
        <path d="M6 6v5M12 6v7M18 6v5" />
        <path d="M3 11h6l-1 5H4z" />
        <path d="M9 13h6l-1 6h-4z" />
        <path d="M15 11h6l-1 5h-4z" />
      </>
    ),
    outdoor: (
      <>
        <circle cx="18" cy="6" r="3" />
        <path d="m2 21 8-13 8 13z" />
        <path d="m10 21 6-9 6 9" />
      </>
    )
  };

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {icons[name] || null}
    </svg>
  );
}

export default WeddingSearchIcon;