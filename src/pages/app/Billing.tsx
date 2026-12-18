import { useEffect, useState } from 'react';
import { Icon } from '../../components/Icon';
import { Empty, Spinner } from '../../components/ui/Empty';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { checkoutPlan, getAccount, getPlans } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import type { AccountInfo, BillingPlan } from '../../lib/types';
import { page, statusNote } from '../../components/ui/page';
import { cx } from '../../components/ui/tw';

export default function Billing() {
  const { patchUser } = useAuth();
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([getPlans(controller.signal), getAccount(controller.signal)])
      .then(([p, a]) => {
        setPlans(p);
        setAccount(a);
      })
      .catch((err) => {
        if (!controller.signal.aborted)
          setError(
            err instanceof Error ? err.message : 'Billing is unavailable.'
          );
      });
    return () => controller.abort();
  }, []);

  const [pendingPlan, setPendingPlan] = useState<'PRO' | 'FREE' | null>(null);

  async function change(plan: 'PRO' | 'FREE') {
    if (plan === 'FREE') {
      setPendingPlan(plan);
      return;
    }
    await applyPlan(plan);
  }

  async function applyPlan(plan: 'PRO' | 'FREE') {
    setBusy(plan);
    setPendingPlan(null);
    setNotice(null);
    try {
      const result = await checkoutPlan(plan);
      setAccount((prev) =>
        prev ? { ...prev, user: result.user, plan: result.plan } : prev
      );
      patchUser({ plan: result.user.plan, planStatus: result.user.planStatus });
      setNotice({ tone: 'success', text: result.message });
    } catch (err) {
      setNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not change plan.',
      });
    } finally {
      setBusy(null);
    }
  }

  const current = account?.plan.id ?? 'FREE';

  return (
    <div className={page.stack}>
      <header className={page.head}>
        <h1>Plan &amp; billing</h1>
        <p>
          Both plans get every signal and every weekly outlook. Pro adds depth
          to the track record.
        </p>
      </header>

      {error ? (
        <section className="card">
          <Empty icon="card" title="Billing unavailable">
            {error}
          </Empty>
        </section>
      ) : !account ? (
        <div className="stack">
          <div className="skeleton" style={{ height: 150 }} />
          <div className="skeleton" style={{ height: 420 }} />
        </div>
      ) : (
        <>
          <section className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-3 max-[560px]:grid-cols-2 [&_.kpi]:flex [&_.kpi]:flex-col [&_.kpi]:gap-1.5 [&_.kpi-value:not(.num)]:font-display [&_.kpi-value:not(.num)]:text-[30px] [&_.kpi-value:not(.num)]:font-medium [&_.kpi-value:not(.num)]:tracking-[-0.02em]">
            <div className="kpi kpi-plum">
              <span className="label">Current plan</span>
              <div className="kpi-value">{account.plan.name}</div>
              <span className="kpi-note">
                Status: {account.user.planStatus?.toLowerCase() ?? 'active'}
              </span>
            </div>
            <div className="kpi">
              <span className="label">History depth</span>
              <div className="kpi-value">
                {account.plan.limits.historyDays}
                <small> days</small>
              </div>
              <span className="kpi-note">
                Up to {account.plan.limits.historyLimit} rows per query
              </span>
            </div>
            <div className="kpi">
              <span className="label">Engine record</span>
              <div className="kpi-value">
                {account.usage.hits}
                <small> / {account.usage.hits + account.usage.misses}</small>
              </div>
              <span className="kpi-note">
                Targets reached of scored trades, all time
              </span>
            </div>
          </section>

          {notice && (
            <div className={statusNote(notice.tone)} role="status">
              <Icon name={notice.tone === 'success' ? 'check' : 'info'} size={18} />
              {notice.text}
            </div>
          )}

          <section className="flex flex-col gap-4">
            <h2 className="font-display text-[26px] font-medium tracking-[-0.02em] text-ink">Your plan</h2>
            <div className="flex flex-wrap items-stretch gap-4">
              {plans.map((plan) => {
                const isCurrent = plan.id === current;
                const pro = plan.id === 'PRO';
                return (
                  <section
                    className={cx(
                      'flex flex-[1_1_360px] flex-col gap-[18px] border p-7 shadow-[var(--shadow-sheet)] max-[760px]:p-6 [&>.btn]:self-start',
                      pro
                        ? 'border-ink bg-[linear-gradient(115deg,#111318_0%,#1a1d23_60%,#0f1115_100%)] text-paper [&_.btn-outline]:border-paper [&_.btn-outline]:text-paper hover:[&_.btn-outline]:bg-paper hover:[&_.btn-outline]:text-ink'
                        : 'border-line bg-sheet text-ink'
                    )}
                    key={plan.id}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-display text-[26px] font-medium tracking-[-0.02em]">{plan.name}</span>
                      {isCurrent && (
                        <span
                          className={cx(
                            'px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em]',
                            pro ? 'bg-amber text-white' : 'bg-cobalt-tint text-cobalt-deep'
                          )}
                        >
                          Current plan
                        </span>
                      )}
                    </div>
                    <div className="flex items-baseline gap-2">
                      <strong className="font-mono text-[46px] font-semibold leading-none tracking-[-0.05em] max-[760px]:text-[38px]">
                        {plan.price}
                      </strong>
                      <span
                        className={cx(
                          'font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em]',
                          pro ? 'text-on-dark-3' : 'text-ink-3'
                        )}
                      >
                        {plan.cadence}
                      </span>
                    </div>
                    <p className={cx('m-0 text-[13.5px] leading-[1.55]', pro ? 'text-on-dark-2' : 'text-ink-2')}>
                      {plan.blurb}
                    </p>
                    <ul className="m-0 flex flex-1 list-none flex-col gap-2.5 p-0">
                      {plan.features.map((feature) => (
                        <li
                          key={feature}
                          className={cx('flex items-center gap-2.5 text-[13.5px]', pro ? 'text-paper' : 'text-ink')}
                        >
                          <span
                            className={cx(
                              'grid size-5 flex-none place-items-center',
                              pro ? 'bg-amber text-white' : 'bg-cobalt-tint text-cobalt-deep'
                            )}
                            aria-hidden="true"
                          >
                            <Icon name="check" size={14} />
                          </span>
                          {feature}
                        </li>
                      ))}
                    </ul>
                    {!isCurrent && (
                      <button
                        className={`btn btn-lg ${pro ? 'btn-accent' : 'btn-outline'}`}
                        disabled={busy !== null}
                        onClick={() => void change(pro ? 'PRO' : 'FREE')}
                      >
                        {busy === plan.id && <Spinner />}
                        {pro ? 'Upgrade to Pro' : 'Switch to Free'}
                      </button>
                    )}
                    <p className={cx('m-0 text-[11.5px] leading-[1.5]', pro ? 'text-on-dark-3' : 'text-ink-3')}>
                      {pro
                        ? 'Renews monthly. Cancel any time.'
                        : isCurrent
                          ? 'Your journal and alerts are included on every plan.'
                          : 'Your journal and alerts stay. History beyond 7 days is hidden until you return to Pro.'}
                    </p>
                  </section>
                );
              })}
            </div>
          </section>

          <section className="flex flex-wrap items-baseline gap-x-4 gap-y-2 border border-amber-line bg-amber-tint px-5 py-4 text-[13px] leading-[1.5] text-amber-deep [&>strong]:font-mono [&>strong]:text-[11px] [&>strong]:font-bold [&>strong]:uppercase [&>strong]:tracking-[0.08em] [&>span]:flex-[1_1_480px]">
            <strong>Test mode</strong>
            <span>
              Checkout is simulated in this build: plan changes apply
              immediately and no card is charged. Connect Stripe in the API
              before taking real payments.
            </span>
          </section>
        </>
      )}

      {pendingPlan === 'FREE' && (
        <ConfirmModal
          title="Move to the Free plan?"
          message="Your signal history drops to 7 days. Your journal trades are kept, but older signals fall outside the history window."
          confirmLabel="Switch to Free"
          danger
          busy={busy === 'FREE'}
          onCancel={() => setPendingPlan(null)}
          onConfirm={() => void applyPlan('FREE')}
        />
      )}
    </div>
  );
}
