const paths = {
  arrow: "M6 18 18 6M7 6h11v11",
  book: "M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14",
  close: "m6 6 12 12M6 18 18 6",
  refresh: "M20 11a8 8 0 0 0-14-5L3 9m0-6v6h6m-5 4a8 8 0 0 0 14 5l3-3m0 6v-6h-6",
  web: "M5 3.8h14a2 2 0 0 1 2 2v12.4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5.8a2 2 0 0 1 2-2Z M3 9h18M6.5 6.5h.1M9.5 6.5h.1",
  api: "M5 3.5h14a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2Zm0 10h14a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2ZM7 7h.1M7 17h.1",
  db: "M4 6c0-4.6 16-4.6 16 0S4 10.6 4 6Zm0 0v12c0 4.6 16 4.6 16 0V6M4 12c0 4.6 16 4.6 16 0",
  monitor: "M5 4h14a2 2 0 0 1 2 2v10H3V6a2 2 0 0 1 2-2Zm7 12v4m-5 0h10",
};

export function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.75">
      <path d={paths[name]} />
    </svg>
  );
}
