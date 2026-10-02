import React from 'react';

/*
 * Compact one-line summary of the term: "8,718 classes · 0 full · as of Oct 1".
 * `stats` is termStats() output from classStats.js (or null while loading).
 * Uses the app's theme tokens from index.css; wraps instead of overflowing on a phone.
 */

const fmtNum = (n) => (typeof n === 'number' ? n.toLocaleString('en-US') : '—');

function parseDate(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

const styles = {
  wrap: {
    display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '2px 6px',
    maxWidth: '100%', minWidth: 0,
    fontSize: 12, lineHeight: 1.4, color: 'var(--color-text-muted)',
  },
  num: { fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--color-text)' },
  full: { fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--color-danger)' },
  sep: { color: 'var(--color-text-faint)' },
  item: { whiteSpace: 'nowrap' },
};

export default function StatsTicker({ stats, source, loadingText = 'Loading…' }) {
  if (!stats) {
    return loadingText
      ? <div className="stats-ticker" style={styles.wrap} aria-live="polite">{loadingText}</div>
      : null;
  }

  const date = parseDate(stats.updatedAt);
  const shortDate = date ? date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : null;
  const fullDate = date
    ? date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    : null;
  const full = stats.fullClasses ?? 0;
  const unknown = stats.unknownSeats ?? 0;

  const title = [
    `${fmtNum(stats.classes)} unique classes in ${fmtNum(stats.options)} enrollment options` +
      (typeof stats.courses === 'number' ? ` across ${fmtNum(stats.courses)} courses` : ''),
    `${fmtNum(full)} full` + (unknown ? `, ${fmtNum(unknown)} with unknown seats` : ''),
    fullDate ? `Data as of ${fullDate}` : null,
    source ? `Source: ${source}` : null,
  ].filter(Boolean).join('\n');

  const parts = [
    <span key="c" style={styles.item}><span style={styles.num}>{fmtNum(stats.classes)}</span> classes</span>,
    <span key="f" style={styles.item}><span style={full ? styles.full : styles.num}>{fmtNum(full)}</span> full</span>,
  ];
  if (shortDate) {
    parts.push(
      <span key="d" style={styles.item}>
        as of <time dateTime={stats.updatedAt} title={fullDate}>{shortDate}</time>
      </span>,
    );
  }
  if (source) parts.push(<span key="s" style={styles.item}>{source}</span>);

  return (
    <div className="stats-ticker" style={styles.wrap} title={title} aria-label={title.replace(/\n/g, '. ')}>
      {parts.flatMap((p, i) => (i ? [<span key={`sep${i}`} style={styles.sep} aria-hidden="true">·</span>, p] : [p]))}
    </div>
  );
}
