// One small set of rounded line icons, drawn the same way as the weather app's own icons:
// a thick stroke with round ends, so everything looks soft and friendly.
const PATHS = {
  back: <path d="M14.5 5.5 8 12l6.5 6.5" />,
  chevron: <path d="m9.5 5.5 6.5 6.5-6.5 6.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  compose: (
    <>
      <path d="M11 5H7.5A2.5 2.5 0 0 0 5 7.5v9A2.5 2.5 0 0 0 7.5 19h9a2.5 2.5 0 0 0 2.5-2.5V13" />
      <path d="m17.2 4.8 2 2L12 14l-2.8.8L10 12z" />
    </>
  ),
  search: (
    <>
      <circle cx="10.8" cy="10.8" r="5.8" />
      <path d="m15.2 15.2 4 4" />
    </>
  ),
  folder: <path d="M4 8a2 2 0 0 1 2-2h3.4l2 2.2H18a2 2 0 0 1 2 2V16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />,
  folderPlus: (
    <>
      <path d="M12.5 18H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3.4l2 2.2H18a2 2 0 0 1 2 2V12" />
      <path d="M18 15v6M15 18h6" />
    </>
  ),
  trash: (
    <>
      <path d="M5 7h14M10 7V5h4v2" />
      <path d="m6.6 7 .8 11.2a1.8 1.8 0 0 0 1.8 1.7h5.6a1.8 1.8 0 0 0 1.8-1.7L17.4 7" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.5M12 7.8v.2" />
    </>
  ),
  heading: (
    <>
      <path d="M5 6h14" />
      <path d="M5 12h9M5 18h6" />
    </>
  ),
  shift: <path d="M12 5 5 12.5h4V19h6v-6.5h4z" />,
  backspace: (
    <>
      <path d="M9 6h10a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 18H9l-5.5-6z" />
      <path d="m12.5 9.5 4 5m0-5-4 5" />
    </>
  ),
  pin: (
    <>
      <path d="M9 4.5h6l-.8 5 2.6 2.7H7.2l2.6-2.7z" />
      <path d="M12 12.2V19.5" />
    </>
  ),
  more: (
    <g fill="currentColor" stroke="none">
      <circle cx="5.5" cy="12" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="18.5" cy="12" r="1.8" />
    </g>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.8v2.4M12 17.8v2.4M3.8 12h2.4M17.8 12h2.4M6.2 6.2l1.7 1.7M16.1 16.1l1.7 1.7M17.8 6.2l-1.7 1.7M7.9 16.1l-1.7 1.7" />
    </>
  ),
  checklist: (
    <>
      <circle cx="6" cy="7" r="2.2" />
      <path d="m5 7 .8.9L7.2 6.2" strokeWidth="1.6" />
      <circle cx="6" cy="16.5" r="2.2" />
      <path d="M11.5 7H20M11.5 16.5H20" />
    </>
  ),
  text: (
    <>
      <path d="M3.8 18.5 8.5 6l4.7 12.5M5.6 14.2h5.8" />
      <path d="M15.5 18.5h5M18 9.5v9" />
    </>
  ),
  table: (
    <>
      <rect x="4" y="5" width="16" height="14" rx="2.6" />
      <path d="M4 10.5h16M10.2 5v14" />
    </>
  ),
  photo: (
    <>
      <rect x="4" y="5" width="16" height="14" rx="2.8" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m5 17 4.6-4.4 3.2 3 2.4-2.2L19.5 17" />
    </>
  ),
  undo: <path d="M9 7 5 11l4 4M5.5 11H14a4.5 4.5 0 0 1 0 9h-2" />,
  redo: <path d="m15 7 4 4-4 4M18.5 11H10a4.5 4.5 0 0 0 0 9h2" />,
  share: (
    <>
      <path d="M12 15V4.5M8 8.2l4-4 4 4" />
      <path d="M7 11.5H6.5A1.5 1.5 0 0 0 5 13v5.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V13a1.5 1.5 0 0 0-1.5-1.5H17" />
    </>
  ),
  duplicate: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2.6" />
      <path d="M15.5 8.5V7a2 2 0 0 0-2-2H7A2 2 0 0 0 5 7v6.5a2 2 0 0 0 2 2h1.5" />
    </>
  ),
  move: (
    <>
      <path d="M4 8a2 2 0 0 1 2-2h3.4l2 2.2H18a2 2 0 0 1 2 2V16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
      <path d="M9 13h6M12.6 10.6 15 13l-2.4 2.4" />
    </>
  ),
  find: (
    <>
      <circle cx="10.5" cy="10.5" r="5.5" />
      <path d="m14.6 14.6 4.6 4.6M8.2 10.5h4.6" />
    </>
  ),
  grid: (
    <>
      <rect x="4.5" y="4.5" width="6.2" height="6.2" rx="1.8" />
      <rect x="13.3" y="4.5" width="6.2" height="6.2" rx="1.8" />
      <rect x="4.5" y="13.3" width="6.2" height="6.2" rx="1.8" />
      <rect x="13.3" y="13.3" width="6.2" height="6.2" rx="1.8" />
    </>
  ),
  list: (
    <>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <g fill="currentColor" stroke="none">
        <circle cx="4.5" cy="6" r="1.6" />
        <circle cx="4.5" cy="12" r="1.6" />
        <circle cx="4.5" cy="18" r="1.6" />
      </g>
    </>
  ),
  link: (
    <>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </>
  ),
  quote: (
    <>
      <path d="M5 17.5V13a5 5 0 0 1 4.5-5M5 13h4v4.5H5z" />
      <path d="M14 17.5V13a5 5 0 0 1 4.5-5M14 13h4v4.5h-4z" />
    </>
  ),
  bullets: (
    <>
      <path d="M9.5 7H20M9.5 12H20M9.5 17H20" />
      <g fill="currentColor" stroke="none">
        <circle cx="5" cy="7" r="1.5" />
        <circle cx="5" cy="12" r="1.5" />
        <circle cx="5" cy="17" r="1.5" />
      </g>
    </>
  ),
  numbers: (
    <>
      <path d="M10.5 7H20M10.5 12H20M10.5 17H20" />
      <path d="M4.5 5.6 6 5v4M4.4 14.8c.4-1.6 2.6-1.2 2.4.3-.1.8-1.4 1.4-2.4 2.4h2.6" strokeWidth="1.6" />
    </>
  ),
  indent: (
    <>
      <path d="M4 6h16M12 12h8M12 18h8" />
      <path d="m4 9.5 3 2.5-3 2.5" />
    </>
  ),
  outdent: (
    <>
      <path d="M4 6h16M12 12h8M12 18h8" />
      <path d="m7 9.5-3 2.5 3 2.5" />
    </>
  ),
  highlight: (
    <>
      <path d="m14.5 5 4.5 4.5-7.2 7.2-4.5-.2-.3-4.3z" />
      <path d="M5 20h8" />
    </>
  ),
  tag: (
    <>
      <path d="M10 5 8.6 19M15.4 5 14 19M5 9h14M4.6 15H18.6" />
    </>
  ),
  select: (
    <>
      <circle cx="12" cy="12" r="7.5" />
      <path d="m8.6 12.2 2.4 2.4 4.4-4.8" />
    </>
  ),
  recover: <path d="M5 11a7 7 0 1 1 1.8 4.7M5 6.5V11h4.5" />,
  sort: (
    <>
      <path d="M8 5v14M4.8 8.2 8 5l3.2 3.2" />
      <path d="M16 19V5M12.8 15.8 16 19l3.2-3.2" />
    </>
  ),
  edit: <path d="m5 19 .8-3.6L16 5.2a2 2 0 0 1 2.8 0l0 0a2 2 0 0 1 0 2.8L8.6 18.2z" />,
  download: (
    <>
      <path d="M12 4.5v10M8 10.8l4 4 4-4" />
      <path d="M5 17.5v1A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-1" />
    </>
  ),
  upload: (
    <>
      <path d="M12 14.5v-10M8 8.2l4-4 4 4" />
      <path d="M5 17.5v1A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-1" />
    </>
  ),
  up: <path d="m6 14.5 6-6 6 6" />,
  down: <path d="m6 9.5 6 6 6-6" />,
  check: <path d="m5.5 12.5 4.2 4.2L18.5 7.6" />,
  flag: <path d="M6 20.5V4M6 5h11.5l-2.8 3.7 2.8 3.8H6" />,
  calendar: (
    <>
      <rect x="4.5" y="6" width="15" height="13.5" rx="3" />
      <path d="M8.5 4v3.5M15.5 4v3.5M4.5 10.5h15" />
    </>
  ),
  bell: (
    <>
      <path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5z" />
      <path d="M10 20.5a2 2 0 0 0 4 0" />
    </>
  ),
  repeat: (
    <>
      <path d="M17 4.5 19.5 7 17 9.5" />
      <path d="M4.5 11v-1A3 3 0 0 1 7.5 7h12" />
      <path d="M7 19.5 4.5 17 7 14.5" />
      <path d="M19.5 13v1a3 3 0 0 1-3 3h-12" />
    </>
  ),
  subtask: (
    <>
      <path d="M6 4v9a3 3 0 0 0 3 3h9" />
      <path d="m14.5 12.5 3.5 3.5-3.5 3.5" />
    </>
  ),
  listPlus: (
    <>
      <path d="M4 7h10M4 12h7M4 17h6" />
      <path d="M17 13v7M13.5 16.5h7" />
    </>
  ),
};

export default function Icon({ name, className = '' }) {
  return (
    <svg
      className={`icon ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}
