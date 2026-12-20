const S = (props) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props} />;

export const Icon = {
  B: () => <S><path d="M3 8h10a3 3 0 1 0-3-3" /><path d="M3 12h15a3 3 0 1 1-3 3" /><path d="M3 16h7" /></S>,
  P: () => <S><circle cx="12" cy="4.5" r="2" /><path d="M10 21v-6l-1-4a3 3 0 0 1 3-4h0a2 2 0 0 1 2 2v1a4 4 0 0 1 0 7v4" /></S>,
  I: () => <S><rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-45 12 12)" /><path d="M10 10l.01 0M14 14l.01 0M10 14l.01 0M14 10l.01 0" /></S>,
  C: () => <S><path d="M12 2v20M4 6l16 12M20 6L4 18" /><path d="M9 3l3 3 3-3M9 21l3-3 3 3" /></S>,
  F: () => <S><path d="M12 22a7 7 0 0 0 7-7c0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-4-2 2-5 5-5 8a7 7 0 0 0 7 7z" /></S>,
  O: () => <S><circle cx="12" cy="12" r="9" /><path d="M12 7v6M12 16.5v.01" /></S>,
  home: () => <S><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" /></S>,
  stock: () => <S><rect x="7" y="3" width="10" height="18" rx="4" /><path d="M7 9h10M10 3V1.5h4V3" /></S>,
  road: () => <S><path d="M8 21L11 3M16 21L13 3" /><path d="M12 7v2M12 13v2M12 19v1" /></S>,
  sms: () => <S><path d="M4 5h16v11H9l-5 4z" /></S>,
  dir: () => <S><circle cx="12" cy="8" r="3.5" /><path d="M5 21a7 7 0 0 1 14 0" /></S>,
  power: () => <S><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></S>,
  water: () => <S><path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z" /><path d="M5 5l14 14" /></S>,
  bell: () => <S><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 21h4" /></S>,
};

export function Bars({ n }) {
  return (
    <span className="bars" aria-hidden="true">
      {[4, 7, 10, 13].map((h, i) => <i key={i} className={i < n ? 'f' : ''} style={{ height: h }} />)}
    </span>
  );
}
