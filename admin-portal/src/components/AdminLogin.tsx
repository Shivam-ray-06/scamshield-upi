import { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { adminLogin, type AuthSession } from '../lib/dashboards';

interface AdminLoginProps {
  onAuthenticated: (session: Extract<AuthSession, { role: 'ADMIN' }>) => void;
}

export function AdminLogin({ onAuthenticated }: AdminLoginProps) {
  const [agentId, setAgentId] = useState('AMEX-OPS-01');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [verifiedModal, setVerifiedModal] = useState<{
    title: string;
    subtitle: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await adminLogin({ agent_id: agentId, password });
      setVerifiedModal({
        title: res.agent_name,
        subtitle: `${res.agent_id} · ${res.department}`,
      });
      window.setTimeout(() => {
        onAuthenticated({
          role: 'ADMIN',
          agent_id: res.agent_id,
          agent_name: res.agent_name,
          department: res.department,
          session_token: res.session_token,
        });
      }, 950);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin authentication failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="lp-stage" aria-label="Company Fraud Operations Login">
      <div className="lp-shell">
        <div className="lp-hero">
          <span className="lp-eyebrow">Internal Company Portal · Restricted Access</span>
          <h1 className="lp-title">Fraud Operations &amp; Live Transaction Center</h1>
          <p className="lp-subtitle">
            Dedicated internal workstation for authorized risk analysts and fraud operations agents to monitor live transactions, inspect anomaly traces, manage mule watchlists, and handle customer escalations.
          </p>

          <div className="lp-role-cards">
            <div className="lp-role-card is-active" style={{ gridColumn: '1 / -1', cursor: 'default' }}>
              <div className="lp-role-card__icon">
                <ShieldAlert size={20} />
              </div>
              <div>
                <strong>Admin &amp; Company Agent Workstation</strong>
                <span>Employee ID &amp; Password · RBI Audited Session</span>
              </div>
            </div>
          </div>

          <div className="lp-trust-strip">
            <div><Lock size={14} /> Isolated from Public Customer Website</div>
            <div><ShieldCheck size={14} /> Immutable RBI Regulatory Audit Trail</div>
          </div>
        </div>

        <div className="lp-card">
          {error && (
            <div className="md-banner md-banner--error" role="alert" style={{ marginBottom: 14 }}>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="md-form lp-form-anim">
            <div className="lp-card__head">
              <span className="md-pill md-pill--warn">Authorized Staff Only</span>
              <h2>Operator Sign-In</h2>
            </div>

            <label className="md-field">
              <span>Employee / Agent ID</span>
              <div className="lp-input-wrap">
                <UserCheck size={15} />
                <input
                  type="text"
                  required
                  value={agentId}
                  onChange={(e) => setAgentId(e.target.value)}
                  placeholder="e.g. AMEX-OPS-01"
                />
              </div>
            </label>

            <label className="md-field">
              <span>Password</span>
              <div className="lp-input-wrap">
                <Lock size={15} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter operator password"
                />
                <button
                  type="button"
                  className="lp-eye-btn"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </label>

            <div className="lp-demo-hint">
              <span>Demo Operator: <code>AMEX-OPS-01</code> / <code>Amex@2026</code></span>
              <button
                type="button"
                className="md-link-btn"
                onClick={() => {
                  setAgentId('AMEX-OPS-01');
                  setPassword('Amex@2026');
                }}
              >
                Auto-fill
              </button>
            </div>

            <button type="submit" className="btn btn--primary lp-submit" disabled={busy}>
              {busy ? 'Authenticating…' : 'Sign In to Fraud Ops Center'}
            </button>
          </form>
        </div>
      </div>

      {verifiedModal && (
        <div className="cx-modal-backdrop" role="dialog" aria-modal="true">
          <div className="cx-modal cx-modal--success">
            <div className="cx-modal__ring">
              <CheckCircle2 size={32} />
            </div>
            <span className="md-pill md-pill--good">COMPANY FRAUD OPS CONSOLE</span>
            <h2>{verifiedModal.title}</h2>
            <p>{verifiedModal.subtitle}</p>
            <div className="cx-progress-line">
              <div className="cx-progress-line__fill" />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
