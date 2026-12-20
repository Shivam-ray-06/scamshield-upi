import { useState } from 'react';
import { LogOut, ShieldAlert } from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminLogin } from './components/AdminLogin';
import type { AuthSession } from './lib/dashboards';

type AdminSession = Extract<AuthSession, { role: 'ADMIN' }>;

export function App() {
  const [session, setSession] = useState<AdminSession | null>(() => {
    try {
      const raw = sessionStorage.getItem('scamshield_admin_session');
      if (raw) {
        const parsed = JSON.parse(raw) as AuthSession;
        return parsed.role === 'ADMIN' ? parsed : null;
      }
      return null;
    } catch {
      return null;
    }
  });

  function handleAuthenticated(next: AdminSession) {
    sessionStorage.setItem('scamshield_admin_session', JSON.stringify(next));
    setSession(next);
  }

  function handleSignOut() {
    sessionStorage.removeItem('scamshield_admin_session');
    setSession(null);
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-paper)', display: 'flex', flexDirection: 'column' }}>
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 300,
          background: '#002970',
          color: '#ffffff',
          borderBottom: '1px solid rgba(255,255,255,0.12)',
          padding: '12px 24px',
        }}
      >
        <div
          style={{
            maxWidth: 1180,
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShieldAlert size={22} color="#00baf2" />
            <div>
              <strong style={{ fontSize: '1.05rem', letterSpacing: '-0.01em' }}>
                ScamShield Fraud Operations
              </strong>
              <div style={{ fontSize: '0.75rem', opacity: 0.78 }}>
                Internal Company &amp; Admin Risk Monitoring Website
              </div>
            </div>
          </div>

          {session && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span
                style={{
                  padding: '5px 12px',
                  borderRadius: 999,
                  background: 'rgba(0, 186, 242, 0.18)',
                  border: '1px solid rgba(0, 186, 242, 0.4)',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                }}
              >
                {session.agent_name} ({session.agent_id})
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  borderRadius: 8,
                  border: '1px solid rgba(255,255,255,0.28)',
                  background: 'transparent',
                  color: '#fff',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <LogOut size={14} />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </header>

      <main style={{ flex: 1 }}>
        {session ? (
          <AdminDashboard />
        ) : (
          <AdminLogin onAuthenticated={handleAuthenticated} />
        )}
      </main>
    </div>
  );
}

export default App;
