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

export interface TicketMessage {
  id: number;
  ticket_id: string;
  sender_role: 'CUSTOMER' | 'COMPANY_AGENT' | string;
  sender_name: string;
  body: string;
  created_at: string;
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
  messages: TicketMessage[];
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

export interface SpamMessage {
  msg_id: string;
  sender: string;
  channel: string;
  content: string;
  detected_category: string;
  risk_score: number;
  action_status: string;
  created_at: string;
}

export interface RbiControls {
  dpdp_consent: boolean;
  daily_upi_cap: number;
  per_txn_cap: number;
  block_collect_requests: boolean;
  international_upi_enabled: boolean;
  cooling_off_new_payee_hours: number;
  zero_liability_window_days: number;
  cyber_helpline: string;
  ombudsman_escalation_days: number;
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
    genuine_amount: number;
    protected_amount: number;
  };
  transactions: DashboardTxn[];
  spam_messages: SpamMessage[];
  support_tickets: SupportTicket[];
  rbi_controls: RbiControls;
}

export interface MuleWatchItem {
  vpa: string;
  name: string | null;
  mule_flag: boolean;
  mule_reason: string | null;
  flagged_at: string | null;
  report_count: number;
}

export interface AdminPolicy {
  warn_threshold: number;
  block_threshold: number;
  high_value_threshold: number;
  auto_block_active_call_new_payee: boolean;
  updated_by: string;
  updated_at: string;
}

export interface AuditLogItem {
  id: number;
  actor: string;
  action: string;
  target_id: string;
  details: string;
  created_at: string;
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
  policy: AdminPolicy;
  audit_logs: AuditLogItem[];
  complaint_count: number;
}

function url(path: string) {
  return `${API_BASE}${path}`;
}

async function reqJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url(path), init);
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      if (body?.error?.message) msg = body.error.message;
    } catch {
      // ignore parse errors
    }
    throw new Error(msg);
  }
  return res.json();
}

export function fetchCustomerOverview(userId?: string): Promise<CustomerOverview> {
  const qs = userId ? `?user_id=${encodeURIComponent(userId)}` : '';
  return reqJson(`/api/v1/customer/overview${qs}`);
}

export function linkBankAccount(payload: {
  bank_name: string;
  last4: string;
  upi_id: string;
  ifsc: string;
}): Promise<LinkedAccount> {
  return reqJson('/api/v1/customer/accounts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function performAccountAction(
  accountId: string,
  action: 'SET_PRIMARY' | 'FREEZE' | 'UNFREEZE' | 'CHECK_BALANCE'
): Promise<LinkedAccount> {
  return reqJson(`/api/v1/customer/accounts/${encodeURIComponent(accountId)}/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action }),
  });
}

export function createAutoPayMandate(payload: {
  merchant_name: string;
  merchant_vpa: string;
  category: string;
  max_amount: number;
  frequency: string;
}): Promise<AutoPayMandate> {
  return reqJson('/api/v1/customer/autopay', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function toggleAutoPayMandate(mandateId: string, enabled: boolean): Promise<AutoPayMandate> {
  return reqJson(`/api/v1/customer/autopay/${encodeURIComponent(mandateId)}/toggle`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled }),
  });
}

export function deleteAutoPayMandate(mandateId: string): Promise<{ ok: boolean }> {
  return reqJson(`/api/v1/customer/autopay/${encodeURIComponent(mandateId)}`, {
    method: 'DELETE',
  });
}

export function reportSpamMessage(payload: {
  sender: string;
  channel: string;
  content: string;
}): Promise<SpamMessage> {
  return reqJson('/api/v1/customer/spam/report', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function updateSpamMessageAction(
  msgId: string,
  action_status: 'BLOCKED_SENDER' | 'CONFIRMED_SPAM' | 'MARKED_SAFE'
): Promise<SpamMessage> {
  return reqJson(`/api/v1/customer/spam/${encodeURIComponent(msgId)}/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action_status }),
  });
}

export function updateRbiUserSettings(payload: {
  daily_upi_cap: number;
  per_txn_cap: number;
  block_collect_requests: boolean;
  international_upi_enabled: boolean;
}): Promise<RbiControls> {
  return reqJson('/api/v1/customer/rbi-settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function createSupportTicket(payload: {
  txn_id?: string;
  category: string;
  subject: string;
  message: string;
  channel: string;
}): Promise<SupportTicket> {
  return reqJson('/api/v1/customer/support/tickets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function postTicketChatMessage(
  ticketId: string,
  payload: {
    sender_role: 'CUSTOMER' | 'COMPANY_AGENT';
    sender_name?: string;
    body: string;
  }
): Promise<TicketMessage> {
  return reqJson(`/api/v1/support/tickets/${encodeURIComponent(ticketId)}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function fetchAdminOverview(): Promise<AdminOverview> {
  return reqJson('/api/v1/admin/overview');
}

export function flagPayeeVpa(payload: {
  vpa: string;
  name?: string;
  mule_flag: boolean;
  mule_reason?: string;
}): Promise<MuleWatchItem> {
  return reqJson('/api/v1/admin/payees/flag', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function overrideLiveTransaction(
  txnId: string,
  action: 'HOLD_SETTLEMENT' | 'CONFIRM_FRAUD_BLOCK_VPA' | 'APPROVE_GENUINE',
  reason?: string
): Promise<{ ok: boolean }> {
  return reqJson(`/api/v1/admin/transactions/${encodeURIComponent(txnId)}/override`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, reason, agent_name: 'Fraud Ops Specialist' }),
  });
}

export function updateAdminPolicy(payload: {
  warn_threshold: number;
  block_threshold: number;
  high_value_threshold: number;
  auto_block_active_call_new_payee: boolean;
}): Promise<AdminPolicy> {
  return reqJson('/api/v1/admin/policies', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, updated_by: 'Fraud Ops Admin' }),
  });
}

export function updateSupportTicketStatus(
  ticketId: string,
  status: string,
  assignedAgent?: string
): Promise<SupportTicket> {
  return reqJson(`/api/v1/admin/tickets/${encodeURIComponent(ticketId)}/status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, assigned_agent: assignedAgent }),
  });
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

export type AuthSession =
  | {
      role: 'ADMIN';
      agent_id: string;
      agent_name: string;
      department: string;
      session_token: string;
    }
  | {
      role: 'CUSTOMER';
      user_id: string;
      customer_name: string;
      masked_mobile: string;
      masked_account: string;
      session_token: string;
    };

export function adminLogin(payload: {
  agent_id: string;
  password: string;
}): Promise<{
  ok: boolean;
  role: 'ADMIN';
  agent_id: string;
  agent_name: string;
  department: string;
  session_token: string;
}> {
  return reqJson('/api/v1/auth/admin-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function sendCustomerOtp(payload: {
  mobile: string;
  account_number: string;
}): Promise<{
  ok: boolean;
  masked_mobile: string;
  masked_account: string;
  demo_otp: string;
  expires_in_seconds: number;
}> {
  return reqJson('/api/v1/auth/customer-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function verifyCustomerOtp(payload: {
  mobile: string;
  account_number: string;
  otp: string;
}): Promise<{
  ok: boolean;
  role: 'CUSTOMER';
  user_id: string;
  customer_name: string;
  masked_mobile: string;
  masked_account: string;
  session_token: string;
}> {
  return reqJson('/api/v1/auth/customer-verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}
