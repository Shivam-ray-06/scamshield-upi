import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Eye,
  RefreshCw,
  ShieldAlert,
  ShieldBan,
  Users,
  XCircle,
} from 'lucide-react';
import {
  fetchAdminOverview,
  flagPayeeVpa,
  formatInr,
  updateSupportTicketStatus,
  type AdminOverview,
  type DashboardTxn,
} from '../lib/dashboards';

export function AdminDashboard() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [selectedTxn, setSelectedTxn] = useState<DashboardTxn | null>(null);

  // Mule watchlist form
  const [vpaInput, setVpaInput] = useState('');
  const [vpaName, setVpaName] = useState('');
  const [vpaReason, setVpaReason] = useState('Manual fraud ops escalation — high velocity fan-in');
  const [flagging, setFlagging] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const overview = await fetchAdminOverview();
      setData(overview);
      setSelectedTxn((prev) => {
        if (!prev && overview.live_transactions.length > 0) {
          return overview.live_transactions[0];
        }
        return prev;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin operations data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(() => {
      void load();
    }, 5000);
    return () => window.clearInterval(id);
  }, [autoRefresh, load]);

  async function handleFlagPayee(e: React.FormEvent) {
    e.preventDefault();
    if (!vpaInput.trim()) return;
    setFlagging(true);
    try {
      await flagPayeeVpa({
        vpa: vpaInput.trim(),
        name: vpaName.trim() || undefined,
        mule_flag: true,
        mule_reason: vpaReason.trim() || 'Flagged by Fraud Ops Agent',
      });
      setVpaInput('');
      setVpaName('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to flag VPA');
    } finally {
      setFlagging(false);
    }
  }

  async function handleToggleMuleFlag(vpa: string, nextFlag: boolean) {
    try {
      await flagPayeeVpa({
        vpa,
        mule_flag: nextFlag,
        mule_reason: nextFlag ? 'Re-flagged by Fraud Ops Agent' : 'Cleared after manual audit',
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update watchlist');
    }
  }

  async function handleTicketAction(ticketId: string, status: string) {
    try {
      await updateSupportTicketStatus(ticketId, status, 'Fraud Ops Specialist');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update ticket status');
    }
  }

  const maxSignalCount = Math.max(
    1,
    ...(data?.algorithm_breakdown.map((b) => b.count) ?? [1])
  );

  return (
    <section className="md-wrap" aria-label="Admin & Company Fraud Operations Dashboard">
      <div className="md-header">
        <div>
          <span className="md-eyebrow">Admin &amp; Company Fraud Operations</span>
          <h1 className="md-title">Live Transaction Monitoring &amp; Anomaly Engine</h1>
          <p className="md-subtitle">
            Real-time company agent console showing how the algorithm flags anomalies, blocks fraud rings, and manages escalations.
          </p>
        </div>
        <div className="md-header__actions">
          <button
            type="button"
            className={`md-toggle ${autoRefresh ? 'md-toggle--on' : ''}`}
            onClick={() => setAutoRefresh((v) => !v)}
          >
            <Activity size={14} />
            Live Feed: {autoRefresh ? 'ON (5s)' : 'Paused'}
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
          <span>Backend unreachable ({error}). Start the Rust server on port 8000 for live monitoring.</span>
        </div>
      )}

      {loading && !data ? (
        <div className="md-card md-empty">Loading fraud operations console…</div>
      ) : data ? (
        <>
          {/* Ops KPIs */}
          <div className="md-kpi-grid">
            <div className="md-card md-kpi">
              <span className="md-kpi__label">Live Transactions Checked</span>
              <strong className="md-kpi__value">{data.total_checked}</strong>
              <span className="md-kpi__meta">
                Avg pre-auth latency: <strong>{data.avg_latency_ms.toFixed(0)} ms</strong>
              </span>
            </div>
            <div className="md-card md-kpi">
              <span className="md-kpi__label">Frauds Blocked</span>
              <strong className="md-kpi__value md-kpi__value--danger">{data.total_blocked}</strong>
              <span className="md-kpi__meta">{data.total_warned} warned · {data.total_passed} passed</span>
            </div>
            <div className="md-card md-kpi">
              <span className="md-kpi__label">Total Exposure Protected</span>
              <strong className="md-kpi__value md-kpi__value--good">
                {formatInr(data.total_protected_amount)}
              </strong>
              <span className="md-kpi__meta">Stopped before settlement</span>
            </div>
            <div className="md-card md-kpi">
              <span className="md-kpi__label">Active Watchlist &amp; Queue</span>
              <strong className="md-kpi__value">
                {data.mule_watch.filter((m) => m.mule_flag).length} VPAs
              </strong>
              <span className="md-kpi__meta">
                {data.support_queue.filter((t) => t.status !== 'RESOLVED').length} open tickets ·{' '}
                {data.complaint_count} complaints
              </span>
            </div>
          </div>

          {/* Algorithm Anomaly Breakdown + Selected Txn Inspector */}
          <div className="md-two-col">
            <div className="md-card">
              <div className="md-card__head">
                <div className="md-card__title-row">
                  <ShieldAlert size={18} />
                  <h2>How the Algorithm Flagged Anomalies</h2>
                </div>
                <span className="md-pill md-pill--info">Deterministic + ML</span>
              </div>
              {data.algorithm_breakdown.length === 0 ? (
                <p className="md-empty-sm">No anomaly triggers recorded yet.</p>
              ) : (
                <div className="md-bars">
                  {data.algorithm_breakdown.slice(0, 8).map((item) => (
                    <div key={item.signal} className="md-bar-row">
                      <div className="md-bar-label">
                        <span>{item.signal.replaceAll('_', ' ')}</span>
                        <strong>{item.count}</strong>
                      </div>
                      <div className="md-progress">
                        <div
                          className="md-progress__bar md-progress__bar--navy"
                          style={{ width: `${Math.round((item.count / maxSignalCount) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="md-card">
              <div className="md-card__head">
                <div className="md-card__title-row">
                  <Eye size={18} />
                  <h2>Anomaly Decision Inspector</h2>
                </div>
                {selectedTxn && (
                  <span className={`md-status md-status--${selectedTxn.decision.toLowerCase()}`}>
                    {selectedTxn.decision}
                  </span>
                )}
              </div>
              {!selectedTxn ? (
                <p className="md-empty-sm">Select any live transaction below to inspect the algorithm trace.</p>
              ) : (
                <div className="md-inspector">
                  <div className="md-inspector__grid">
                    <div>
                      <span className="md-row-sub">Txn ID</span>
                      <strong><code>{selectedTxn.txn_id}</code></strong>
                    </div>
                    <div>
                      <span className="md-row-sub">Payee VPA</span>
                      <strong><code>{selectedTxn.payee_vpa}</code></strong>
                    </div>
                    <div>
                      <span className="md-row-sub">ML Model Score</span>
                      <strong>{selectedTxn.model_score}/100</strong>
                    </div>
                    <div>
                      <span className="md-row-sub">Final Risk Score</span>
                      <strong>{selectedTxn.risk_score}/100</strong>
                    </div>
                    <div>
                      <span className="md-row-sub">Active Call Signal</span>
                      <strong>{selectedTxn.on_active_call ? 'YES (Coercion Risk)' : 'No'}</strong>
                    </div>
                    <div>
                      <span className="md-row-sub">Cool-Off Enforced</span>
                      <strong>{selectedTxn.cooloff_seconds}s</strong>
                    </div>
                  </div>
                  <div className="md-inspector__section">
                    <span className="md-row-sub">Guardrails Fired</span>
                    <div className="md-chip-row">
                      {selectedTxn.guardrails.length === 0 ? (
                        <span className="md-pill">None (clean)</span>
                      ) : (
                        selectedTxn.guardrails.map((g) => (
                          <span key={g} className="md-pill md-pill--warn">{g}</span>
                        ))
                      )}
                    </div>
                  </div>
                  <div className="md-inspector__section">
                    <span className="md-row-sub">Algorithm Feature Snapshot</span>
                    <pre className="md-json">
                      {JSON.stringify(selectedTxn.features, null, 2)}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Live Transaction Feed */}
          <div className="md-card">
            <div className="md-card__head">
              <div className="md-card__title-row">
                <Activity size={18} />
                <h2>Live Transaction Feed (Company Agent Monitor)</h2>
              </div>
              <span className="md-pill md-pill--good">Showing latest {data.live_transactions.length}</span>
            </div>
            <div className="md-table-wrap">
              <table className="md-table">
                <thead>
                  <tr>
                    <th>Txn ID</th>
                    <th>User</th>
                    <th>Payee VPA</th>
                    <th>Amount</th>
                    <th>Model / Final Risk</th>
                    <th>Decision</th>
                    <th>Scam Vector</th>
                    <th>Latency</th>
                    <th>Inspect</th>
                  </tr>
                </thead>
                <tbody>
                  {data.live_transactions.slice(0, 25).map((t) => (
                    <tr
                      key={t.txn_id}
                      className={selectedTxn?.txn_id === t.txn_id ? 'is-selected' : ''}
                    >
                      <td><code>{t.txn_id.slice(0, 12)}</code></td>
                      <td>{t.user_id}</td>
                      <td><code>{t.payee_vpa}</code></td>
                      <td><strong>{formatInr(t.amount)}</strong></td>
                      <td>{t.model_score} → <strong>{t.risk_score}</strong></td>
                      <td>
                        <span className={`md-status md-status--${t.decision.toLowerCase()}`}>
                          {t.decision === 'PASS' && <CheckCircle2 size={13} />}
                          {t.decision === 'WARN' && <AlertTriangle size={13} />}
                          {t.decision === 'BLOCK' && <XCircle size={13} />}
                          {t.decision}
                        </span>
                      </td>
                      <td>{t.scam_type}</td>
                      <td>{t.latency_ms}ms</td>
                      <td>
                        <button
                          type="button"
                          className="md-link-btn"
                          onClick={() => setSelectedTxn(t)}
                        >
                          Trace
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mule Watchlist + Human Support Escalation Queue */}
          <div className="md-two-col">
            <div className="md-card">
              <div className="md-card__head">
                <div className="md-card__title-row">
                  <ShieldBan size={18} />
                  <h2>Mule Account &amp; VPA Watchlist</h2>
                </div>
                <span className="md-pill md-pill--warn">
                  {data.mule_watch.filter((m) => m.mule_flag).length} blocked
                </span>
              </div>

              <form onSubmit={handleFlagPayee} className="md-form" style={{ marginBottom: 14 }}>
                <div className="md-form-row">
                  <label className="md-field">
                    <span>VPA to Flag</span>
                    <input
                      type="text"
                      required
                      value={vpaInput}
                      onChange={(e) => setVpaInput(e.target.value)}
                      placeholder="suspect@ybl"
                    />
                  </label>
                  <label className="md-field">
                    <span>Entity / Holder Name</span>
                    <input
                      type="text"
                      value={vpaName}
                      onChange={(e) => setVpaName(e.target.value)}
                      placeholder="Optional"
                    />
                  </label>
                </div>
                <label className="md-field">
                  <span>Reason (Audit Log)</span>
                  <input
                    type="text"
                    value={vpaReason}
                    onChange={(e) => setVpaReason(e.target.value)}
                  />
                </label>
                <button type="submit" className="btn btn--primary" disabled={flagging}>
                  {flagging ? 'Flagging…' : 'Add to Mule Watchlist'}
                </button>
              </form>

              <div className="md-list">
                {data.mule_watch.map((m) => (
                  <div key={m.vpa} className="md-list-row">
                    <div>
                      <div className="md-row-title">
                        <code>{m.vpa}</code>
                        {m.mule_flag ? (
                          <span className="md-status md-status--block">MULE</span>
                        ) : (
                          <span className="md-status md-status--pass">CLEAN</span>
                        )}
                      </div>
                      <div className="md-row-sub">
                        {m.mule_reason || m.name || 'No adverse note'} · {m.report_count} reports
                      </div>
                    </div>
                    <button
                      type="button"
                      className="md-link-btn"
                      onClick={() => void handleToggleMuleFlag(m.vpa, !m.mule_flag)}
                    >
                      {m.mule_flag ? 'Clear Flag' : 'Flag Mule'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="md-card">
              <div className="md-card__head">
                <div className="md-card__title-row">
                  <Users size={18} />
                  <h2>Company Agent Escalation Queue</h2>
                </div>
                <span className="md-pill md-pill--info">{data.support_queue.length} tickets</span>
              </div>
              <div className="md-list">
                {data.support_queue.map((t) => (
                  <div key={t.ticket_id} className="md-spam-item">
                    <div className="md-row-title">
                      <strong>{t.ticket_id} · {t.subject}</strong>
                      <span className="md-pill md-pill--info">{t.status}</span>
                    </div>
                    <p className="md-spam-snippet">{t.message}</p>
                    <div className="md-row-sub" style={{ marginBottom: 8 }}>
                      User: {t.user_id} · {t.category} · {t.channel.replace('_', ' ')}
                      {t.assigned_agent ? ` · ${t.assigned_agent}` : ''}
                    </div>
                    <div className="md-chip-row">
                      <button
                        type="button"
                        className="md-link-btn"
                        onClick={() => void handleTicketAction(t.ticket_id, 'IN_REVIEW')}
                      >
                        Claim / In Review
                      </button>
                      <button
                        type="button"
                        className="md-link-btn"
                        onClick={() => void handleTicketAction(t.ticket_id, 'ESCALATED_OMBUDSMAN')}
                      >
                        Escalate RBI Ombudsman
                      </button>
                      <button
                        type="button"
                        className="md-link-btn"
                        onClick={() => void handleTicketAction(t.ticket_id, 'RESOLVED')}
                      >
                        Mark Resolved
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
}
