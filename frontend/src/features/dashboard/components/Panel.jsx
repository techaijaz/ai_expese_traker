import { Link } from 'react-router-dom';

export const CARD = 'min-w-0 rounded-[26px] border border-border bg-bg2 p-5 shadow-[0_18px_40px_-26px_rgba(0,0,0,0.35)]';

/**
 * One dashboard card. `data` is undefined while loading and an Error when the
 * request failed, so a card never shows zero money it does not know about.
 */
export default function Panel({ title, note, aside, to, linkText = 'View all', data, what, onRetry, className = '', children }) {
  const failed = data instanceof Error;
  const waiting = data === undefined;
  let body;
  if (failed) {
    body = (
      <div className="py-4 text-[13px] text-text2">
        <p>Could not load {what}.</p>
        <button type="button" onClick={onRetry} className="mt-2 rounded-[999px] border border-border px-3 py-1.5 text-xs font-semibold text-text hover:bg-bg3">
          Try again
        </button>
      </div>
    );
  } else if (waiting) {
    body = <div className="mt-3 h-28 rounded-2xl bg-bg3 animate-pulse" aria-label="Loading" />;
  } else {
    body = children(data);
  }

  return (
    <section className={`${CARD} ${className}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="font-headline text-lg font-semibold text-text">{title}</h2>
        {aside && !failed && !waiting && <span className="text-xs text-text3">{aside}</span>}
        {to && (
          <Link to={to} className="shrink-0 text-[13px] font-bold text-accent">
            {linkText}
          </Link>
        )}
      </div>
      {note && <p className="text-xs text-text3">{note}</p>}
      {body}
    </section>
  );
}

export const Empty = ({ children }) => <p className="py-6 text-center text-xs text-text3">{children}</p>;

/** A row of a card list: a square mark, two or three lines, and something on the right. */
export function Row({ mark, tone = 'bg-bg3 text-text2', title, children, right }) {
  return (
    <div className="flex items-center gap-3 border-t border-border py-3">
      <div className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-[15px] font-headline font-bold ${tone}`}>{mark}</div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-bold text-text">{title}</div>
        {children}
      </div>
      {right}
    </div>
  );
}
