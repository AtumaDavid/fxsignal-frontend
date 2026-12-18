import { useEffect, useState } from 'react';
import { adminApi } from '../lib/api';
import type { ResearchMilestone } from '../lib/types';

const STATUS: Record<ResearchMilestone['status'], { label: string; tag: string }> = {
  due: { label: 'Review due', tag: 'tag tag-down' },
  waiting: { label: 'Collecting', tag: 'tag' },
  reviewed: { label: 'Reviewed', tag: 'tag tag-up' },
};

const day = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Admin → Research review: the decisions the research left for later, how
 * much live evidence each has, and what to decide (fixed in advance). Due
 * items are also sent to admins in the app and by email, monthly until marked
 * reviewed here.
 */
export function ResearchReviewPanel() {
  const [items, setItems] = useState<ResearchMilestone[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    adminApi
      .researchReview(controller.signal)
      .then((r) => setItems(r.milestones))
      .catch((err) => {
        if (!controller.signal.aborted)
          setError(err instanceof Error ? err.message : 'Could not load the research review.');
      });
    return () => controller.abort();
  }, []);

  // Reminder links land on /admin#research: scroll once the list has loaded.
  useEffect(() => {
    if (items && window.location.hash === '#research')
      document.getElementById('research')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [items]);

  async function mark(m: ResearchMilestone, reviewed: boolean) {
    setBusy(m.key);
    try {
      const note = (notes[m.key] ?? m.note ?? '').trim() || null;
      const r = await adminApi.markResearchReview(m.key, reviewed, note);
      setItems(r.milestones);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setBusy(null);
    }
  }

  const due = items?.filter((m) => m.status === 'due').length ?? 0;

  return (
    <section className="panel" id="research">
      <div className="panel-head">
        <div>
          <h2>Research review</h2>
          <p>
            Decisions that wait for live evidence. Each has its target and its
            decision fixed in advance. When one is due you get a notification
            and an email, monthly until you mark it reviewed.
          </p>
        </div>
        {due > 0 && <span className="tag tag-down">{due} due</span>}
      </div>

      {error && (
        <div className="panel-body">
          <div className="alert alert-error" role="alert">{error}</div>
        </div>
      )}
      {!items && !error && (
        <div className="panel-body">
          <div className="skeleton" style={{ height: 120 }} />
        </div>
      )}

      {items && (
        <div className="rows">
          {items.map((m) => {
            const pct = Math.min(100, Math.round((m.have / m.need) * 100));
            const expanded = open === m.key || m.status === 'due';
            return (
              <div key={m.key} className="row" style={{ alignItems: 'start', flexWrap: 'wrap', gap: 10 }}>
                <span className={STATUS[m.status].tag}>{STATUS[m.status].label}</span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="text-[14.5px] font-semibold leading-[1.35] text-ink">{m.title}</div>
                  <div className="text-[13px] leading-[1.5] text-ink-3">
                    {Math.min(m.have, m.need)} of {m.need} {m.unit}
                    {m.status === 'waiting' && m.eta ? `, due around ${day(m.eta)}` : ''}
                    {m.status === 'reviewed' && m.reviewedAt ? `, reviewed ${day(m.reviewedAt)}` : ''}
                  </div>
                  <div className={`meter ${m.status === 'due' ? '[&>span]:bg-vermilion' : '[&>span]:bg-ink'}`} style={{ marginTop: 6, maxWidth: 320 }}>
                    <span style={{ width: `${pct}%` }} />
                  </div>
                  {expanded ? (
                    <div className="stack" style={{ gap: 8, marginTop: 10, fontSize: 15, lineHeight: 1.5 }}>
                      <div><strong>Now: </strong>{m.summary}</div>
                      <div><strong>Decision: </strong>{m.decision}</div>
                      <div>
                        <strong>How: </strong>
                        {m.howTo.map((h) => (
                          <code key={h} style={{ display: 'block', marginTop: 2 }}>{h}</code>
                        ))}
                      </div>
                      {m.status !== 'waiting' && (
                        <>
                          <textarea
                            className="input textarea"
                            rows={2}
                            placeholder="What you found and decided (kept here for next time)"
                            value={notes[m.key] ?? m.note ?? ''}
                            onChange={(e) => setNotes((n) => ({ ...n, [m.key]: e.target.value }))}
                          />
                          <div>
                            {m.status === 'due' ? (
                              <button className="btn btn-primary btn-sm" disabled={busy === m.key} onClick={() => void mark(m, true)}>
                                Mark reviewed
                              </button>
                            ) : (
                              <button className="btn btn-ghost btn-sm" disabled={busy === m.key} onClick={() => void mark(m, false)}>
                                Reopen
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
                    <button
                      className="btn btn-ghost btn-sm"
                      style={{ marginTop: 6, paddingLeft: 0 }}
                      onClick={() => setOpen(m.key)}
                    >
                      Details
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
