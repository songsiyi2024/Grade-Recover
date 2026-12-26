const glyphs = {
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4.5 21v-1a6 6 0 0 1 6-6h3a6 6 0 0 1 6 6v1",
  lock: "M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Zm1 0V7a5 5 0 0 1 10 0v3m-5 4v3",
  shield: "M12 2 4 5v6c0 5.5 4 9 8 11 4-2 8-5.5 8-11V5ZM8.5 12l2.5 2.5 5-5",
  eye: "M2 12c5-10 15-10 20 0-5 10-15 10-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  hide: "M3 3l18 18M10 5q7-2 12 7l-3 4M6 7q-3 2-4 5 4 9 14 7M10 10a3 3 0 0 0 4 4",
  right: "M4 12h16m-6-6 6 6-6 6",
  back: "M20 12H4m6 6-6-6 6-6",
  settings: "M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M11 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  bars: "M3 21V11h4v10zM10 21V7h4v14zM17 21V3h4v18z",
  close: "M5 5l14 14M5 19 19 5",
  link: "M5 19 19 5M6 5h13v13",
  paste: "M8 5H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-3M8 3h8v4H8ZM8 12h8m-8 4h6",
};

export function SymbolIcon({name}: { name: keyof typeof glyphs }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={glyphs[name]} /></svg>;
}
