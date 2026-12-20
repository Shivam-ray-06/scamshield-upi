const API_BASE =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL ||
  '';

export interface LinkedAccount {
  account_id: string;
  bank_name: string;
  masked_account: string;
  upi_id: string;
  ifsc: string;
  balance: number;
  daily_limit: number;
  daily_used: number;
  is_primary: boolean;
  status: string;
}

export interface AutoPayMandate {
  mandate_id: string;
  merchant_name: string;
  merchant_vpa: string;
  category: string;
  max_amount: number;
  frequency: string;
  next_debit_date: string;
  enabled: boolean;
  last_updated: string;
}

export interface SupportTicket {
  ticket_id: string;
  user_id: string;
  txn_id: string | null;
  category: string;
  subject: string;
  message: string;
  status: string;
  channel: string;
  assigned_agent: string | null;
  sla_deadline: string;
  created_at: string;
}

export interface DashboardTxn {
  txn_id: string;
  user_id: string;
  payee_vpa: string;
  payee_name: string | null;
  amount: number;
  txn_type: string;
  note: string | null;
  shared_message: string | null;
  on_active_call: boolean;
  model_score: number;
  risk_score: number;
  decision: 'PASS' | 'WARN' | 'BLOCK' | string;
  scam_type: string;
  cooloff_seconds: number;
  latency_ms: number;
  reasons: Array<Record<string, unknown>>;
  guardrails: string[];
  features: Record<string, unknown>;
  last_action: string | null;
  created_at: string;
}

export interface FlaggedMessage {
  txn_id: string;
  source_vpa: string;
  payee_name: string | null;
  amount: number;
  scam_type: string;
  risk_score: number;
  decision: string;
  snippet: string;
  created_at: string;
}

export interface CustomerOverview {
  user_id: string;
  accounts: LinkedAccount[];
  total_balance: number;
  total_daily_limit: number;
  total_daily_used: number;
  autopay_mandates: AutoPayMandate[];
  payment_summary: {
    total_count: number;
    genuine_count: number;
    flagged_count: number;
    blocked_count: number;
    total_amount: number;
    protected_amount: number;
  };
  transactions: DashboardTxn[];
  flagged_messages: FlaggedMessage[];
  support_tickets: SupportTicket[];
  rbi_controls: {
    dpdp_consent: boolean;
    cooling_off_new_payee_hours: number;
    zero_liability_window_days: number;
    cyber_helpline: string;
    ombudsman_escalation_days: number;
    daily_upi_cap: number;
  };
}

export interface MuleWatchItem {
  vpa: string;
  name: string | null;
  mule_flag: boolean;
  mule_reason: string | null;
  flagged_at: string | null;
  report_count: number;
}

export interface AdminOverview {
  total_checked: number;
  total_blocked: number;
  total_warned: number;
  total_passed: number;
  total_protected_amount: number;
  avg_latency_ms: number;
  live_transactions: DashboardTxn[];
  mule_watch: MuleWatchItem[];
  algorithm_breakdown: Array<{ signal: string; count: number }>;
  support_queue: SupportTicket[];
  complaint_count: number;
}

function url(path: string) {
  return `${API_BASE}${path}`;
}

export async function fetchCustomerOverview(userId?: string): Promise<CustomerOverview> {
  const qs = userId ? `?user_id=${encodeURIComponent(userId)}` : '';
  const res = await fetch(url(`/api/v1/customer/overview${qs}`));
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function toggleAutoPayMandate(
  mandateId: string,
  enabled: boolean
): Promise<AutoPayMandate> {
  const res = await fetch(url(`/api/v1/customer/autopay/${encodeURIComponent(mandateId)}/toggle`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function createSupportTicket(payload: {
  txn_id?: string;
  category: string;
  subject: string;
  message: string;
  channel: string;
}): Promise<SupportTicket> {
  const res = await fetch(url('/api/v1/customer/support/tickets'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function fetchAdminOverview(): Promise<AdminOverview> {
  const res = await fetch(url('/api/v1/admin/overview'));
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function flagPayeeVpa(payload: {
  vpa: string;
  name?: string;
  mule_flag: boolean;
  mule_reason?: string;
}): Promise<MuleWatchItem> {
  const res = await fetch(url('/api/v1/admin/payees/flag'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function updateSupportTicketStatus(
  ticketId: string,
  status: string,
  assignedAgent?: string
): Promise<SupportTicket> {
  const res = await fetch(url(`/api/v1/admin/tickets/${encodeURIComponent(ticketId)}/status`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, assigned_agent: assignedAgent }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}
