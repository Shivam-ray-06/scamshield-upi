import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  Headphones,
  Lock,
  MessageSquareWarning,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  createSupportTicket,
  fetchCustomerOverview,
  formatInr,
  toggleAutoPayMandate,
  type CustomerOverview,
} from '../lib/dashboards';

interface CustomerDashboardProps {
  dpdpAllowed: boolean;
  onToggleDpdp: (allowed: boolean) => void;
  onOpenComplaintForTxn?: (txnId: string) => void;
}

type TxnFilter = 'ALL' | 'PASS' | 'WARN' | 'BLOCK';

export function CustomerDashboard({
  dpdpAllowed,
  onToggleDpdp,
  onOpenComplaintForTxn,
}: CustomerDashboardProps) {
  const [data, setData] = useState<CustomerOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<TxnFilter>('ALL');
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [showBalances, setShowBalances] = useState(false);

  // Human Live Support form state (NO AI agents)
  const [ticketCategory, setTicketCategory] = useState('SUSPICIOUS_SMS');
  const [ticketChannel, setTicketChannel] = useState('HUMAN_CHAT');
  const [ticketTxnId, setTicketTxnId] = useState('');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [submittingTicket, setSubmittingTicket] = useState(false);
  const [ticketSuccess, setTicketSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const overview = await fetchCustomerOverview();
      setData(overview);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleToggleAutoPay(mandateId: string, nextEnabled: boolean) {
    setTogglingId(mandateId);
    try {
      const updated = await toggleAutoPayMandate(mandateId, nextEnabled);
      setData((prev) =>
        prev
          ? {
              ...prev,
              autopay_mandates: prev.autopay_mandates.map((m) =>
                m.mandate_id === mandateId ? updated : m
              ),
            }
          : prev
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update AutoPay mandate');
    } finally {
      setTogglingId(null);
    }
  }

  async function handleSubmitTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!ticketSubject.trim() || !ticketMessage.trim()) return;
    setSubmittingTicket(true);
    setTicketSuccess(null);
    try {
      const created = await createSupportTicket({
        txn_id: ticketTxnId.trim() || undefined,
        category: ticketCategory,
        subject: ticketSubject.trim(),
        message: ticketMessage.trim(),
        channel: ticketChannel,
      });
      setData((prev) =>
        prev ? { ...prev, support_tickets: [created, ...prev.support_tickets] } : prev
      );
      setTicketSubject('');
      setTicketMessage('');
      setTicketTxnId('');
      setTicketSuccess(
        `Ticket ${created.ticket_id} assigned to our human support queue (SLA: ${ticketCategory.includes('FRAUD') ? '4 hrs' : '24 hrs'}).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create support ticket');
    } finally {
      setSubmittingTicket(false);
    }
  }

  const filteredTxns = (data?.transactions ?? []).filter((t) =>
    filter === 'ALL' ? true : t.decision === filter
  );

  const dailyPct =
    data && data.total_daily_limit > 0
      ? Math.min(100, Math.round((data.total_daily_used / data.total_daily_limit) * 100))
      : 0;

  return (
    <section className="md-wrap" aria-label="Customer Master Dashboard">
      <div className="md-header">
        <div>
          <span className="md-eyebrow">Customer Master Dashboard</span>
          <h1 className="md-title">Accounts, Payments, AutoPay &amp; Support</h1>
          <p className="md-subtitle">
            RBI-compliant transaction review, mandate controls, flagged spam alerts, and direct human support desk.
          </p>
        </div>
        <div className="md-header__actions">
          <button
            type="button"
            className="btn btn--card"
            onClick={() => setShowBalances((v) => !v)}
          >
            <Banknote size={16} />
            {showBalances ? 'Mask Balances' : 'Check Balances'}
          </button>
          <button type="button" className="btn btn--primary" onClick={() => void load()}>
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="md-banner md-banner--error" role="alert">
          <AlertTriangle size={16} />
          <span>Backend unreachable ({error}). Start the Rust server on port 8000 to view live data.</span>
        </div>
      )}

      {loading && !data ? (
        <div className="md-card md-empty">Loading customer dashboard…</div>
      ) : data ? (
        <>
          {/* KPI Strip */}
          <div className="md-kpi-grid">
            <div className="md-card md-kpi">
              <span className="md-kpi__label">Total Connected Balance</span>
              <strong className="md-kpi__value">
                {showBalances ? formatInr(data.total_balance) : '₹ •••,•••.••'}
              </strong>
              <span className="md-kpi__meta">{data.accounts.length} linked bank accounts</span>
            </div>
            <div className="md-card md-kpi">
              <span className="md-kpi__label">Total Payments Reviewed</span>
              <strong className="md-kpi__value">{data.payment_summary.total_count}</strong>
              <span className="md-kpi__meta">
                {data.payment_summary.genuine_count} genuine ·{' '}
                {data.payment_summary.flagged_count} flagged ·{' '}
                {data.payment_summary.blocked_count} blocked
              </span>
            </div>
            <div className="md-card md-kpi">
              <span className="md-kpi__label">Amount Protected</span>
              <strong className="md-kpi__value md-kpi__value--good">
                {formatInr(data.payment_summary.protected_amount)}
              </strong>
              <span className="md-kpi__meta">Held or blocked prior to UPI PIN</span>
            </div>
            <div className="md-card md-kpi">
              <span className="md-kpi__label">Daily UPI Limit Used</span>
              <strong className="md-kpi__value">
                {formatInr(data.total_daily_used)}
              </strong>
              <div className="md-progress" aria-label="Daily UPI limit usage">
                <div className="md-progress__bar" style={{ width: `${dailyPct}%` }} />
              </div>
              <span className="md-kpi__meta">
                {dailyPct}% of {formatInr(data.total_daily_limit)} cap
              </span>
            </div>
          </div>

          {/* Connected Accounts + UPI AutoPay */}
          <div className="md-two-col">
            <div className="md-card">
              <div className="md-card__head">
                <div className="md-card__title-row">
                  <Building2 size={18} />
                  <h2>Connected Bank Accounts ({data.accounts.length})</h2>
                </div>
                <span className="md-pill md-pill--info">NPCI / RBI Masked</span>
              </div>
              <div className="md-list">
                {data.accounts.map((acc) => (
                  <div key={acc.account_id} className="md-list-row">
                    <div>
                      <div className="md-row-title">
                        <strong>{acc.bank_name}</strong>
                        {acc.is_primary && <span className="md-pill md-pill--good">Primary</span>}
                      </div>
                      <div className="md-row-sub">
                        {acc.masked_account} · {acc.ifsc} · <code>{acc.upi_id}</code>
                      </div>
                    </div>
                    <div className="md-row-right">
                      <strong>{showBalances ? formatInr(acc.balance) : '₹ ••••'}</strong>
                      <span className="md-row-sub">
                        Limit {formatInr(acc.daily_limit)}/day
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="md-card">
              <div className="md-card__head">
                <div className="md-card__title-row">
                  <CreditCard size={18} />
                  <h2>UPI AutoPay Mandates</h2>
                </div>
                <span className="md-pill md-pill--info">
                  {data.autopay_mandates.filter((m) => m.enabled).length} active
                </span>
              </div>
              <div className="md-list">
                {data.autopay_mandates.map((m) => (
                  <div key={m.mandate_id} className="md-list-row">
                    <div>
                      <div className="md-row-title">
                        <strong>{m.merchant_name}</strong>
                        <span className="md-pill">{m.category}</span>
                      </div>
                      <div className="md-row-sub">
                        Up to {formatInr(m.max_amount)} / {m.frequency.toLowerCase()} · Next:{' '}
                        {m.next_debit_date}
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`md-toggle ${m.enabled ? 'md-toggle--on' : ''}`}
                      disabled={togglingId === m.mandate_id}
                      onClick={() => void handleToggleAutoPay(m.mandate_id, !m.enabled)}
                      aria-pressed={m.enabled}
                    >
                      {togglingId === m.mandate_id
                        ? 'Saving…'
                        : m.enabled
                          ? 'Enabled'
                          : 'Disabled'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Transaction Review (Genuine + Flagged + Blocked) */}
          <div className="md-card">
            <div className="md-card__head">
              <div className="md-card__title-row">
                <ShieldCheck size={18} />
                <h2>Total Payments &amp; Transaction Review</h2>
              </div>
              <div className="md-filter-pills" role="group" aria-label="Filter transactions">
                {(['ALL', 'PASS', 'WARN', 'BLOCK'] as TxnFilter[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    className={`md-filter-btn ${filter === f ? 'is-active' : ''}`}
                    onClick={() => setFilter(f)}
                  >
                    {f === 'ALL'
                      ? 'All'
                      : f === 'PASS'
                        ? 'Genuine'
                        : f === 'WARN'
                          ? 'Flagged'
                          : 'Blocked'}
                  </button>
                ))}
              </div>
            </div>
            <div className="md-table-wrap">
              <table className="md-table">
                <thead>
                  <tr>
                    <th>Txn ID</th>
                    <th>Payee / VPA</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Risk Score</th>
                    <th>Category</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTxns.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="md-table-empty">
                        No transactions match this filter.
                      </td>
                    </tr>
                  ) : (
                    filteredTxns.slice(0, 20).map((t) => (
                      <tr key={t.txn_id}>
                        <td><code>{t.txn_id.slice(0, 12)}</code></td>
                        <td>
                          <strong>{t.payee_name || t.payee_vpa}</strong>
                          <div className="md-row-sub"><code>{t.payee_vpa}</code></div>
                        </td>
                        <td><strong>{formatInr(t.amount)}</strong></td>
                        <td>
                          <span className={`md-status md-status--${t.decision.toLowerCase()}`}>
                            {t.decision === 'PASS' && <CheckCircle2 size={13} />}
                            {t.decision === 'WARN' && <AlertTriangle size={13} />}
                            {t.decision === 'BLOCK' && <XCircle size={13} />}
                            {t.decision === 'PASS' ? 'GENUINE' : t.decision}
                          </span>
                        </td>
                        <td>{t.risk_score}/100</td>
                        <td>{t.scam_type}</td>
                        <td>
                          {onOpenComplaintForTxn && t.decision !== 'PASS' ? (
                            <button
                              type="button"
                              className="md-link-btn"
                              onClick={() => onOpenComplaintForTxn(t.txn_id)}
                            >
                              Raise Dispute
                            </button>
                          ) : (
                            <span className="md-row-sub">{t.last_action || 'Reviewed'}</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Customer Support: Flagged Messages & Human Live Support */}
          <div className="md-two-col">
            <div className="md-card">
              <div className="md-card__head">
                <div className="md-card__title-row">
                  <MessageSquareWarning size={18} />
                  <h2>Flagged Messages &amp; Spam Alerts</h2>
                </div>
                <span className="md-pill md-pill--warn">
                  {data.flagged_messages.length} flagged
                </span>
              </div>
              <div className="md-list">
                {data.flagged_messages.length === 0 ? (
                  <p className="md-empty-sm">No suspicious messages or spam alerts recorded.</p>
                ) : (
                  data.flagged_messages.map((msg) => (
                    <div key={msg.txn_id} className="md-spam-item">
                      <div className="md-row-title">
                        <strong>{msg.payee_name || msg.source_vpa}</strong>
                        <span className={`md-status md-status--${msg.decision.toLowerCase()}`}>
                          Risk {msg.risk_score}
                        </span>
                      </div>
                      <p className="md-spam-snippet">{msg.snippet}</p>
                      <div className="md-row-sub">
                        <code>{msg.source_vpa}</code> · {formatInr(msg.amount)} · {msg.scam_type}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="md-card">
              <div className="md-card__head">
                <div className="md-card__title-row">
                  <Headphones size={18} />
                  <h2>Human Live Support Desk</h2>
                </div>
                <span className="md-pill md-pill--good">24×7 Human Agents</span>
              </div>
              <p className="md-row-sub" style={{ marginBottom: 12 }}>
                Direct escalation to our verified fraud operations specialists. No automated bots.
              </p>

              <form onSubmit={handleSubmitTicket} className="md-form">
                <div className="md-form-row">
                  <label className="md-field">
                    <span>Issue Category</span>
                    <select
                      value={ticketCategory}
                      onChange={(e) => setTicketCategory(e.target.value)}
                    >
                      <option value="SUSPICIOUS_SMS">Flagged Message / Spam</option>
                      <option value="UNAUTHORIZED_FRAUD">Unauthorized / Fraud Debit</option>
                      <option value="AUTOPAY_ISSUE">UPI AutoPay Mandate Issue</option>
                      <option value="KYC_GRIEVANCE">KYC / Account Grievance</option>
                    </select>
                  </label>
                  <label className="md-field">
                    <span>Support Channel</span>
                    <select
                      value={ticketChannel}
                      onChange={(e) => setTicketChannel(e.target.value)}
                    >
                      <option value="HUMAN_CHAT">Human Live Chat</option>
                      <option value="PHONE_CALLBACK">Priority Phone Callback</option>
                      <option value="BRANCH_ESCALATION">Nodal Officer Email</option>
                    </select>
                  </label>
                </div>
                <label className="md-field">
                  <span>Transaction ID (Optional)</span>
                  <input
                    type="text"
                    value={ticketTxnId}
                    onChange={(e) => setTicketTxnId(e.target.value)}
                    placeholder="e.g. txn_abc123"
                  />
                </label>
                <label className="md-field">
                  <span>Subject</span>
                  <input
                    type="text"
                    required
                    value={ticketSubject}
                    onChange={(e) => setTicketSubject(e.target.value)}
                    placeholder="Short summary of the issue"
                  />
                </label>
                <label className="md-field">
                  <span>Details for Support Specialist</span>
                  <textarea
                    rows={3}
                    required
                    value={ticketMessage}
                    onChange={(e) => setTicketMessage(e.target.value)}
                    placeholder="Share sender number, SMS text, or payment details…"
                  />
                </label>
                {ticketSuccess && <div className="md-inline-ok">{ticketSuccess}</div>}
                <button type="submit" className="btn btn--primary" disabled={submittingTicket}>
                  <PhoneCall size={15} />
                  {submittingTicket ? 'Submitting…' : 'Connect to Human Support'}
                </button>
              </form>

              <div className="md-ticket-list">
                <h3>Your Active Support Tickets</h3>
                {data.support_tickets.map((t) => (
                  <div key={t.ticket_id} className="md-list-row">
                    <div>
                      <div className="md-row-title">
                        <strong>{t.ticket_id}</strong>
                        <span className="md-pill md-pill--info">{t.status}</span>
                      </div>
                      <div className="md-row-sub">{t.subject}</div>
                      <div className="md-row-sub">
                        {t.assigned_agent ? `Assigned: ${t.assigned_agent}` : 'Queued for next human specialist'}
                      </div>
                    </div>
                    <span className="md-row-sub">{t.channel.replace('_', ' ')}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* RBI & Regulatory Compliance Strip */}
          <div className="md-card md-rbi">
            <div className="md-card__head">
              <div className="md-card__title-row">
                <Lock size={18} />
                <h2>RBI, NPCI &amp; DPDP Act Consumer Protections</h2>
              </div>
              <button
                type="button"
                className={`md-toggle ${dpdpAllowed ? 'md-toggle--on' : ''}`}
                onClick={() => onToggleDpdp(!dpdpAllowed)}
              >
                DPDP Consent: {dpdpAllowed ? 'Granted' : 'Withdrawn'}
              </button>
            </div>
            <div className="md-rbi-grid">
              <div>
                <strong>Cyber Crime Helpline</strong>
                <p>Call <code>{data.rbi_controls.cyber_helpline}</code> or visit cybercrime.gov.in immediately for financial fraud.</p>
              </div>
              <div>
                <strong>RBI Zero-Liability Rule</strong>
                <p>Report unauthorized transactions within {data.rbi_controls.zero_liability_window_days} working days for limited/zero liability protection.</p>
              </div>
              <div>
                <strong>New Payee Cooling-Off</strong>
                <p>High-value transfers to first-time payees trigger a {data.rbi_controls.cooling_off_new_payee_hours}-hour risk limit check.</p>
              </div>
              <div>
                <strong>RBI Banking Ombudsman</strong>
                <p>Unresolved complaints after {data.rbi_controls.ombudsman_escalation_days} days can be escalated to RBI CMS Portal.</p>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
}
