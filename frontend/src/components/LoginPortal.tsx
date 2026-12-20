import { useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Phone,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import {
  adminLogin,
  sendCustomerOtp,
  verifyCustomerOtp,
  type AuthSession,
} from '../lib/dashboards';

interface LoginPortalProps {
  onAuthenticated: (session: AuthSession) => void;
  onOpenSimulator?: () => void;
}

type LoginMode = 'customer' | 'admin';

export function LoginPortal({ onAuthenticated, onOpenSimulator }: LoginPortalProps) {
  const [mode, setMode] = useState<LoginMode>('customer');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Customer OTP flow
  const [mobile, setMobile] = useState('9876543210');
  const [accountNumber, setAccountNumber] = useState('482100914821');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [smsPopup, setSmsPopup] = useState<{ maskedMobile: string; code: string } | null>(null);

  // Admin ID + Password flow
  const [agentId, setAgentId] = useState('AMEX-OPS-01');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Cinematic Verification Pop-up
  const [verifiedModal, setVerifiedModal] = useState<{
    title: string;
    subtitle: string;
    badge: string;
  } | null>(null);

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await sendCustomerOtp({ mobile, account_number: accountNumber });
      setOtpSent(true);
      setSmsPopup({ maskedMobile: res.masked_mobile, code: res.demo_otp });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to dispatch OTP');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyCustomer(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await verifyCustomerOtp({ mobile, account_number: accountNumber, otp });
      setSmsPopup(null);
      setVerifiedModal({
        title: `Welcome, ${res.customer_name}`,
        subtitle: `Account ${res.masked_account} · RBI 2FA Session Verified`,
        badge: 'CUSTOMER BANKING PORTAL',
      });
      window.setTimeout(() => {
        onAuthenticated({
          role: 'CUSTOMER',
          user_id: res.user_id,
          customer_name: res.customer_name,
          masked_mobile: res.masked_mobile,
          masked_account: res.masked_account,
          session_token: res.session_token,
        });
      }, 950);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await adminLogin({ agent_id: agentId, password });
      setVerifiedModal({
        title: res.agent_name,
        subtitle: `${res.agent_id} · ${res.department}`,
        badge: 'COMPANY FRAUD OPS CONSOLE',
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
    <section className="lp-stage" aria-label="Secure Banking & Fraud Operations Login">
      <div className="lp-shell">
        <div className="lp-hero">
          <span className="lp-eyebrow">RBI &amp; NPCI Security Gateway</span>
          <h1 className="lp-title">Choose Your Secure Portal</h1>
          <p className="lp-subtitle">
            Sign in as a <strong>Customer</strong> with your registered Mobile, Bank Account &amp; OTP, or as an <strong>Admin / Company Agent</strong> to monitor live transactions and fraud anomalies.
          </p>

          <div className="lp-role-cards" role="tablist" aria-label="Login Portal Options">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'customer'}
              className={`lp-role-card ${mode === 'customer' ? 'is-active' : ''}`}
              onClick={() => {
                setMode('customer');
                setError(null);
              }}
            >
              <div className="lp-role-card__icon">
                <Smartphone size={20} />
              </div>
              <div>
                <strong>Customer Login</strong>
                <span>Mobile · Account No. · OTP</span>
              </div>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={mode === 'admin'}
              className={`lp-role-card ${mode === 'admin' ? 'is-active' : ''}`}
              onClick={() => {
                setMode('admin');
                setError(null);
              }}
            >
              <div className="lp-role-card__icon">
                <ShieldCheck size={20} />
              </div>
              <div>
                <strong>Admin &amp; Company Agent</strong>
                <span>Employee ID · Password</span>
              </div>
            </button>
          </div>

          <div className="lp-trust-strip">
            <div><Lock size={14} /> 256-bit TLS &amp; DPDP 2023 Compliant</div>
            <div><UserCheck size={14} /> Zero AI Agents in Support Desk</div>
          </div>

          {onOpenSimulator && (
            <button
              type="button"
              className="lp-sim-link"
              onClick={onOpenSimulator}
            >
              Open Pre-Transaction UPI Fraud Simulator <ArrowRight size={14} />
            </button>
          )}
        </div>

        <div className="lp-card">
          {error && (
            <div className="md-banner md-banner--error" role="alert" style={{ marginBottom: 14 }}>
              <span>{error}</span>
            </div>
          )}

          {mode === 'customer' ? (
            <form
              onSubmit={otpSent ? handleVerifyCustomer : handleSendOtp}
              className="md-form lp-form-anim"
              key="customer-form"
            >
              <div className="lp-card__head">
                <span className="md-pill md-pill--info">Customer 2FA Login</span>
                <h2>Verify Mobile &amp; Bank Account</h2>
              </div>

              <label className="md-field">
                <span>Registered Mobile Number (+91)</span>
                <div className="lp-input-wrap">
                  <Phone size={15} />
                  <input
                    type="tel"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="10-digit mobile number"
                    disabled={otpSent}
                  />
                </div>
              </label>

              <label className="md-field">
                <span>Bank Account Number</span>
                <div className="lp-input-wrap">
                  <Building2 size={15} />
                  <input
                    type="text"
                    required
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    placeholder="Enter linked account number"
                    disabled={otpSent}
                  />
                </div>
              </label>

              {otpSent && (
                <label className="md-field lp-otp-reveal">
                  <span>Enter 6-Digit SMS OTP</span>
                  <div className="lp-input-wrap">
                    <KeyRound size={15} />
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      placeholder="6-digit OTP"
                      autoFocus
                    />
                  </div>
                </label>
              )}

              <div className="lp-actions">
                <button type="submit" className="btn btn--primary lp-submit" disabled={busy}>
                  {busy
                    ? 'Verifying…'
                    : otpSent
                      ? 'Verify OTP & Open Customer Dashboard'
                      : 'Send 2FA OTP'}
                </button>
                {otpSent && (
                  <button
                    type="button"
                    className="btn btn--card"
                    onClick={() => {
                      setOtpSent(false);
                      setOtp('');
                      setSmsPopup(null);
                    }}
                  >
                    Change Number
                  </button>
                )}
              </div>
            </form>
          ) : (
            <form onSubmit={handleAdminLogin} className="md-form lp-form-anim" key="admin-form">
              <div className="lp-card__head">
                <span className="md-pill md-pill--warn">Restricted Company Access</span>
                <h2>Admin &amp; Fraud Ops Sign-In</h2>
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
                <span>Demo Credentials: <code>AMEX-OPS-01</code> / <code>Amex@2026</code></span>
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
                {busy ? 'Authenticating…' : 'Sign In to Fraud Ops Dashboard'}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Cinematic SMS OTP Pop-up Toast */}
      {smsPopup && (
        <div className="cx-toast" role="status">
          <div className="cx-toast__badge">SMS OTP</div>
          <div className="cx-toast__body">
            <strong>OTP sent to {smsPopup.maskedMobile}</strong>
            <span>
              Your verification code is <code>{smsPopup.code}</code> (valid 3 min)
            </span>
          </div>
          <button
            type="button"
            className="md-link-btn"
            onClick={() => setOtp(smsPopup.code)}
          >
            Use {smsPopup.code}
          </button>
        </div>
      )}

      {/* Cinematic Session Verified Pop-up Modal */}
      {verifiedModal && (
        <div className="cx-modal-backdrop" role="dialog" aria-modal="true">
          <div className="cx-modal cx-modal--success">
            <div className="cx-modal__ring">
              <CheckCircle2 size={32} />
            </div>
            <span className="md-pill md-pill--good">{verifiedModal.badge}</span>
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
