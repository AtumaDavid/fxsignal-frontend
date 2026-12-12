import { useEffect, useState } from 'react';
import { Icon } from '../../components/Icon';
import { Empty, Spinner } from '../../components/ui/Empty';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { checkoutPlan, getAccount, getPlans } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import type { AccountInfo, BillingPlan } from '../../lib/types';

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
    <div className="bl">
      <header className="wa-head">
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
          <div className="skeleton" style={{ height: 150, borderRadius: 28 }} />
          <div className="skeleton" style={{ height: 420, borderRadius: 32 }} />
        </div>
      ) : (
        <>
          <section className="bl-kpis">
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
            <div className={`bl-notice ${notice.tone}`} role="status">
              <Icon name={notice.tone === 'success' ? 'check' : 'info'} size={18} />
              {notice.text}
            </div>
          )}

          <section className="bl-plans-wrap">
            <h2 className="bl-h2">Your plan</h2>
            <div className="bl-plans">
              {plans.map((plan) => {
                const isCurrent = plan.id === current;
                const pro = plan.id === 'PRO';
                return (
                  <section className={`bl-plan${pro ? ' pro' : ''}`} key={plan.id}>
                    <div className="bl-plan-name">
                      <span>{plan.name}</span>
                      {isCurrent && <span className="bl-current">Current plan</span>}
                    </div>
                    <div className="bl-price">
                      <strong>{plan.price}</strong>
                      <span>{plan.cadence}</span>
                    </div>
                    <p className="bl-blurb">{plan.blurb}</p>
                    <ul className="bl-features">
                      {plan.features.map((feature) => (
                        <li key={feature}>
                          <span className="bl-tick" aria-hidden="true">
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
                    <p className="bl-foot">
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

          <section className="bl-test">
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
