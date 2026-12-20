use axum::{
    extract::{Path, Query, State},
    Json,
};
use chrono::Duration as ChronoDuration;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

use crate::app::AppState;
use crate::db;
use crate::demo_data::DEMO_USER;
use crate::errors::ApiError;
use crate::timeutil::{now_iso, now_ist};

#[derive(Deserialize)]
pub struct CustomerQuery {
    pub user_id: Option<String>,
}

#[derive(Serialize, Clone)]
pub struct LinkedAccountItem {
    pub account_id: String,
    pub bank_name: String,
    pub masked_account: String,
    pub upi_id: String,
    pub ifsc: String,
    pub balance: f64,
    pub daily_limit: f64,
    pub daily_used: f64,
    pub is_primary: bool,
    pub status: String,
}

#[derive(Serialize, Clone)]
pub struct AutoPayMandateItem {
    pub mandate_id: String,
    pub merchant_name: String,
    pub merchant_vpa: String,
    pub category: String,
    pub max_amount: f64,
    pub frequency: String,
    pub next_debit_date: String,
    pub enabled: bool,
    pub last_updated: String,
}

#[derive(Serialize, Clone)]
pub struct SupportTicketItem {
    pub ticket_id: String,
    pub user_id: String,
    pub txn_id: Option<String>,
    pub category: String,
    pub subject: String,
    pub message: String,
    pub status: String,
    pub channel: String,
    pub assigned_agent: Option<String>,
    pub sla_deadline: String,
    pub created_at: String,
}

#[derive(Serialize)]
pub struct PaymentSummary {
    pub total_count: usize,
    pub genuine_count: usize,
    pub flagged_count: usize,
    pub blocked_count: usize,
    pub total_amount: f64,
    pub protected_amount: f64,
}

#[derive(Serialize)]
pub struct FlaggedMessageItem {
    pub txn_id: String,
    pub source_vpa: String,
    pub payee_name: Option<String>,
    pub amount: f64,
    pub scam_type: String,
    pub risk_score: i64,
    pub decision: String,
    pub snippet: String,
    pub created_at: String,
}

#[derive(Serialize)]
pub struct DashboardTxnItem {
    pub txn_id: String,
    pub user_id: String,
    pub payee_vpa: String,
    pub payee_name: Option<String>,
    pub amount: f64,
    pub txn_type: String,
    pub note: Option<String>,
    pub shared_message: Option<String>,
    pub on_active_call: bool,
    pub model_score: i64,
    pub risk_score: i64,
    pub decision: String,
    pub scam_type: String,
    pub cooloff_seconds: i64,
    pub latency_ms: i64,
    pub reasons: Vec<serde_json::Value>,
    pub guardrails: Vec<String>,
    pub features: serde_json::Value,
    pub last_action: Option<String>,
    pub created_at: String,
}

#[derive(Serialize)]
pub struct RbiControls {
    pub dpdp_consent: bool,
    pub cooling_off_new_payee_hours: i64,
    pub zero_liability_window_days: i64,
    pub cyber_helpline: String,
    pub ombudsman_escalation_days: i64,
    pub daily_upi_cap: f64,
}

#[derive(Serialize)]
pub struct CustomerOverviewResponse {
    pub user_id: String,
    pub accounts: Vec<LinkedAccountItem>,
    pub total_balance: f64,
    pub total_daily_limit: f64,
    pub total_daily_used: f64,
    pub autopay_mandates: Vec<AutoPayMandateItem>,
    pub payment_summary: PaymentSummary,
    pub transactions: Vec<DashboardTxnItem>,
    pub flagged_messages: Vec<FlaggedMessageItem>,
    pub support_tickets: Vec<SupportTicketItem>,
    pub rbi_controls: RbiControls,
}

#[derive(Serialize)]
pub struct MuleWatchItem {
    pub vpa: String,
    pub name: Option<String>,
    pub mule_flag: bool,
    pub mule_reason: Option<String>,
    pub flagged_at: Option<String>,
    pub report_count: i64,
}

#[derive(Serialize)]
pub struct AlgorithmSignalCount {
    pub signal: String,
    pub count: usize,
}

#[derive(Serialize)]
pub struct AdminOverviewResponse {
    pub total_checked: usize,
    pub total_blocked: usize,
    pub total_warned: usize,
    pub total_passed: usize,
    pub total_protected_amount: f64,
    pub avg_latency_ms: f64,
    pub live_transactions: Vec<DashboardTxnItem>,
    pub mule_watch: Vec<MuleWatchItem>,
    pub algorithm_breakdown: Vec<AlgorithmSignalCount>,
    pub support_queue: Vec<SupportTicketItem>,
    pub complaint_count: i64,
}

#[derive(Deserialize)]
pub struct ToggleAutoPayRequest {
    pub enabled: bool,
}

#[derive(Deserialize)]
pub struct CreateTicketRequest {
    pub user_id: Option<String>,
    pub txn_id: Option<String>,
    pub category: String,
    pub subject: String,
    pub message: String,
    pub channel: Option<String>,
}

#[derive(Deserialize)]
pub struct FlagPayeeRequest {
    pub vpa: String,
    pub name: Option<String>,
    pub mule_flag: bool,
    pub mule_reason: Option<String>,
}

#[derive(Deserialize)]
pub struct UpdateTicketStatusRequest {
    pub status: String,
    pub assigned_agent: Option<String>,
}

fn ensure_dashboard_tables_and_seed(conn: &Connection, user_id: &str) -> Result<(), rusqlite::Error> {
    conn.execute_batch(db::SCHEMA)?;
    let ts = now_iso();

    let acc_count: i64 = conn.query_row(
        "SELECT COUNT(*) FROM linked_accounts WHERE user_id = ?1",
        params![user_id],
        |r| r.get(0),
    )?;
    if acc_count == 0 {
        conn.execute(
            "INSERT OR IGNORE INTO linked_accounts
             (account_id, user_id, bank_name, masked_account, upi_id, ifsc, balance, daily_limit, daily_used, is_primary, status)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 'ACTIVE')",
            params![
                format!("acc_{user_id}_1"),
                user_id,
                "HDFC Bank",
                "XXXX-XXXX-4821",
                "arjun.mehta@paytm",
                "HDFC0001204",
                148250.75,
                100000.0,
                18450.0,
                1
            ],
        )?;
        conn.execute(
            "INSERT OR IGNORE INTO linked_accounts
             (account_id, user_id, bank_name, masked_account, upi_id, ifsc, balance, daily_limit, daily_used, is_primary, status)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 'ACTIVE')",
            params![
                format!("acc_{user_id}_2"),
                user_id,
                "ICICI Bank",
                "XXXX-XXXX-9014",
                "arjun.savings@okicici",
                "ICIC0000391",
                64200.00,
                50000.0,
                4200.0,
                0
            ],
        )?;
        conn.execute(
            "INSERT OR IGNORE INTO linked_accounts
             (account_id, user_id, bank_name, masked_account, upi_id, ifsc, balance, daily_limit, daily_used, is_primary, status)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 'ACTIVE')",
            params![
                format!("acc_{user_id}_3"),
                user_id,
                "State Bank of India",
                "XXXX-XXXX-3317",
                "arjun.sbi@ybl",
                "SBIN0004521",
                31890.40,
                50000.0,
                0.0,
                0
            ],
        )?;
    }

    let mp_count: i64 = conn.query_row(
        "SELECT COUNT(*) FROM autopay_mandates WHERE user_id = ?1",
        params![user_id],
        |r| r.get(0),
    )?;
    if mp_count == 0 {
        let next_month = (now_ist() + ChronoDuration::days(12)).format("%Y-%m-%d").to_string();
        let next_week = (now_ist() + ChronoDuration::days(5)).format("%Y-%m-%d").to_string();
        let next_bill = (now_ist() + ChronoDuration::days(18)).format("%Y-%m-%d").to_string();

        let defaults = [
            ("ap_sip_01", "Nifty 50 Index SIP", "cams.mf@paytm", "Mutual Fund SIP", 5000.0, "MONTHLY", next_month.as_str(), 1),
            ("ap_elec_02", "Tata Power Electricity", "tatapower.bbps@paytm", "Utility Bill", 3500.0, "MONTHLY", next_bill.as_str(), 1),
            ("ap_ott_03", "StreamBox Family Plan", "streambox@hdfcbank", "Subscription", 649.0, "MONTHLY", next_week.as_str(), 1),
            ("ap_ins_04", "Term Life Insurance", "hdfclife.autopay@paytm", "Insurance", 1850.0, "MONTHLY", next_month.as_str(), 0),
        ];
        for (id, name, vpa, cat, max_amt, freq, next_dt, enabled) in defaults {
            conn.execute(
                "INSERT OR IGNORE INTO autopay_mandates
                 (mandate_id, user_id, merchant_name, merchant_vpa, category, max_amount, frequency, next_debit_date, enabled, last_updated)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
                params![id, user_id, name, vpa, cat, max_amt, freq, next_dt, enabled, ts],
            )?;
        }
    }

    let tkt_count: i64 = conn.query_row("SELECT COUNT(*) FROM support_tickets", [], |r| r.get(0))?;
    if tkt_count == 0 {
        let sla = (now_ist() + ChronoDuration::hours(24)).to_rfc3339();
        conn.execute(
            "INSERT OR IGNORE INTO support_tickets
             (ticket_id, user_id, txn_id, category, subject, message, status, channel, assigned_agent, sla_deadline, created_at)
             VALUES (?1, ?2, NULL, 'SUSPICIOUS_SMS', 'Fake KYC expiry SMS received',
                     'Received SMS claiming Paytm KYC expires tonight with unknown link. Please confirm if genuine.',
                     'IN_REVIEW', 'HUMAN_CHAT', 'Priya Nair (Fraud Desk)', ?3, ?4)",
            params!["TKT-1042", user_id, sla, ts],
        )?;
    }

    Ok(())
}

fn fetch_transactions(conn: &Connection, user_filter: Option<&str>, limit: i64) -> Result<Vec<DashboardTxnItem>, rusqlite::Error> {
    let sql_all = "SELECT
        c.txn_id, c.user_id, c.payee_vpa, c.payee_name, c.amount, c.txn_type,
        c.note, c.shared_message, c.on_active_call, c.model_score, c.risk_score,
        c.decision, c.scam_type, c.cooloff_seconds, c.latency_ms,
        c.reasons_json, c.guardrails_json, c.features_json, c.created_at,
        (SELECT a.action FROM actions a WHERE a.txn_id = c.txn_id ORDER BY a.id DESC LIMIT 1) AS last_action
        FROM checks c
        ORDER BY c.created_at DESC, c.txn_id DESC
        LIMIT ?1";

    let sql_user = "SELECT
        c.txn_id, c.user_id, c.payee_vpa, c.payee_name, c.amount, c.txn_type,
        c.note, c.shared_message, c.on_active_call, c.model_score, c.risk_score,
        c.decision, c.scam_type, c.cooloff_seconds, c.latency_ms,
        c.reasons_json, c.guardrails_json, c.features_json, c.created_at,
        (SELECT a.action FROM actions a WHERE a.txn_id = c.txn_id ORDER BY a.id DESC LIMIT 1) AS last_action
        FROM checks c
        WHERE c.user_id = ?1
        ORDER BY c.created_at DESC, c.txn_id DESC
        LIMIT ?2";

    let map_row = |r: &rusqlite::Row<'_>| -> rusqlite::Result<DashboardTxnItem> {
        let reasons_str: String = r.get(15)?;
        let guardrails_str: String = r.get(16)?;
        let features_str: String = r.get(17)?;
        let reasons: Vec<serde_json::Value> = serde_json::from_str(&reasons_str).unwrap_or_default();
        let guardrails: Vec<String> = serde_json::from_str(&guardrails_str).unwrap_or_default();
        let features: serde_json::Value = serde_json::from_str(&features_str).unwrap_or(serde_json::json!({}));

        Ok(DashboardTxnItem {
            txn_id: r.get(0)?,
            user_id: r.get(1)?,
            payee_vpa: r.get(2)?,
            payee_name: r.get(3)?,
            amount: r.get(4)?,
            txn_type: r.get(5)?,
            note: r.get(6)?,
            shared_message: r.get(7)?,
            on_active_call: r.get::<_, i64>(8)? != 0,
            model_score: r.get(9)?,
            risk_score: r.get(10)?,
            decision: r.get(11)?,
            scam_type: r.get(12)?,
            cooloff_seconds: r.get(13)?,
            latency_ms: r.get(14)?,
            reasons,
            guardrails,
            features,
            created_at: r.get(18)?,
            last_action: r.get(19)?,
        })
    };

    let mut items = Vec::new();
    if let Some(uid) = user_filter {
        let mut stmt = conn.prepare(sql_user)?;
        let rows = stmt.query_map(params![uid, limit], map_row)?;
        for row in rows {
            items.push(row?);
        }
    } else {
        let mut stmt = conn.prepare(sql_all)?;
        let rows = stmt.query_map(params![limit], map_row)?;
        for row in rows {
            items.push(row?);
        }
    }
    Ok(items)
}

fn fetch_tickets(conn: &Connection, user_filter: Option<&str>) -> Result<Vec<SupportTicketItem>, rusqlite::Error> {
    let map_row = |r: &rusqlite::Row<'_>| -> rusqlite::Result<SupportTicketItem> {
        Ok(SupportTicketItem {
            ticket_id: r.get(0)?,
            user_id: r.get(1)?,
            txn_id: r.get(2)?,
            category: r.get(3)?,
            subject: r.get(4)?,
            message: r.get(5)?,
            status: r.get(6)?,
            channel: r.get(7)?,
            assigned_agent: r.get(8)?,
            sla_deadline: r.get(9)?,
            created_at: r.get(10)?,
        })
    };
    let mut items = Vec::new();
    if let Some(uid) = user_filter {
        let mut stmt = conn.prepare(
            "SELECT ticket_id, user_id, txn_id, category, subject, message, status, channel, assigned_agent, sla_deadline, created_at
             FROM support_tickets WHERE user_id = ?1 ORDER BY created_at DESC",
        )?;
        let rows = stmt.query_map(params![uid], map_row)?;
        for row in rows {
            items.push(row?);
        }
    } else {
        let mut stmt = conn.prepare(
            "SELECT ticket_id, user_id, txn_id, category, subject, message, status, channel, assigned_agent, sla_deadline, created_at
             FROM support_tickets ORDER BY created_at DESC",
        )?;
        let rows = stmt.query_map([], map_row)?;
        for row in rows {
            items.push(row?);
        }
    }
    Ok(items)
}

pub async fn customer_overview(
    State(state): State<AppState>,
    Query(query): Query<CustomerQuery>,
) -> Result<Json<CustomerOverviewResponse>, ApiError> {
    let user_id = query.user_id.unwrap_or_else(|| DEMO_USER.to_string());
    let conn = db::connect(&state.config.db_path)
        .map_err(|e| ApiError::internal(format!("Database connect error: {e}")))?;
    ensure_dashboard_tables_and_seed(&conn, &user_id)
        .map_err(|e| ApiError::internal(format!("Dashboard seed error: {e}")))?;

    let mut acc_stmt = conn
        .prepare(
            "SELECT account_id, bank_name, masked_account, upi_id, ifsc, balance, daily_limit, daily_used, is_primary, status
             FROM linked_accounts WHERE user_id = ?1 ORDER BY is_primary DESC, bank_name ASC",
        )
        .map_err(|e| ApiError::internal(format!("Account query error: {e}")))?;
    let accounts: Vec<LinkedAccountItem> = acc_stmt
        .query_map(params![user_id], |r| {
            Ok(LinkedAccountItem {
                account_id: r.get(0)?,
                bank_name: r.get(1)?,
                masked_account: r.get(2)?,
                upi_id: r.get(3)?,
                ifsc: r.get(4)?,
                balance: r.get(5)?,
                daily_limit: r.get(6)?,
                daily_used: r.get(7)?,
                is_primary: r.get::<_, i64>(8)? != 0,
                status: r.get(9)?,
            })
        })
        .map_err(|e| ApiError::internal(format!("Account map error: {e}")))?
        .filter_map(Result::ok)
        .collect();

    let total_balance: f64 = accounts.iter().map(|a| a.balance).sum();
    let total_daily_limit: f64 = accounts.iter().map(|a| a.daily_limit).sum();
    let total_daily_used: f64 = accounts.iter().map(|a| a.daily_used).sum();

    let mut ap_stmt = conn
        .prepare(
            "SELECT mandate_id, merchant_name, merchant_vpa, category, max_amount, frequency, next_debit_date, enabled, last_updated
             FROM autopay_mandates WHERE user_id = ?1 ORDER BY merchant_name ASC",
        )
        .map_err(|e| ApiError::internal(format!("AutoPay query error: {e}")))?;
    let autopay_mandates: Vec<AutoPayMandateItem> = ap_stmt
        .query_map(params![user_id], |r| {
            Ok(AutoPayMandateItem {
                mandate_id: r.get(0)?,
                merchant_name: r.get(1)?,
                merchant_vpa: r.get(2)?,
                category: r.get(3)?,
                max_amount: r.get(4)?,
                frequency: r.get(5)?,
                next_debit_date: r.get(6)?,
                enabled: r.get::<_, i64>(7)? != 0,
                last_updated: r.get(8)?,
            })
        })
        .map_err(|e| ApiError::internal(format!("AutoPay map error: {e}")))?
        .filter_map(Result::ok)
        .collect();

    let mut transactions = fetch_transactions(&conn, Some(&user_id), 50)
        .map_err(|e| ApiError::internal(format!("Transactions query error: {e}")))?;
    if transactions.is_empty() {
        transactions = fetch_transactions(&conn, None, 50)
            .map_err(|e| ApiError::internal(format!("Transactions fallback error: {e}")))?;
    }

    let genuine_count = transactions.iter().filter(|t| t.decision == "PASS").count();
    let flagged_count = transactions.iter().filter(|t| t.decision == "WARN").count();
    let blocked_count = transactions.iter().filter(|t| t.decision == "BLOCK").count();
    let total_amount: f64 = transactions.iter().map(|t| t.amount).sum();
    let protected_amount: f64 = transactions
        .iter()
        .filter(|t| t.decision == "BLOCK" || t.decision == "WARN")
        .map(|t| t.amount)
        .sum();

    let flagged_messages: Vec<FlaggedMessageItem> = transactions
        .iter()
        .filter(|t| {
            t.decision != "PASS"
                || t.shared_message.as_ref().is_some_and(|m| !m.trim().is_empty())
        })
        .take(15)
        .map(|t| {
            let snippet = t
                .shared_message
                .clone()
                .filter(|s| !s.trim().is_empty())
                .or_else(|| t.note.clone().filter(|s| !s.trim().is_empty()))
                .unwrap_or_else(|| format!("Suspicious {} attempt flagged by ScamShield algorithm.", t.scam_type));
            FlaggedMessageItem {
                txn_id: t.txn_id.clone(),
                source_vpa: t.payee_vpa.clone(),
                payee_name: t.payee_name.clone(),
                amount: t.amount,
                scam_type: t.scam_type.clone(),
                risk_score: t.risk_score,
                decision: t.decision.clone(),
                snippet,
                created_at: t.created_at.clone(),
            }
        })
        .collect();

    let support_tickets = fetch_tickets(&conn, Some(&user_id))
        .map_err(|e| ApiError::internal(format!("Tickets query error: {e}")))?;

    let dpdp_consent: bool = conn
        .query_row(
            "SELECT consent FROM users WHERE user_id = ?1",
            params![user_id],
            |r| r.get::<_, i64>(0),
        )
        .map(|c| c != 0)
        .unwrap_or(false);

    Ok(Json(CustomerOverviewResponse {
        user_id,
        accounts,
        total_balance,
        total_daily_limit,
        total_daily_used,
        autopay_mandates,
        payment_summary: PaymentSummary {
            total_count: transactions.len(),
            genuine_count,
            flagged_count,
            blocked_count,
            total_amount,
            protected_amount,
        },
        transactions,
        flagged_messages,
        support_tickets,
        rbi_controls: RbiControls {
            dpdp_consent,
            cooling_off_new_payee_hours: 24,
            zero_liability_window_days: 3,
            cyber_helpline: "1930".to_string(),
            ombudsman_escalation_days: 30,
            daily_upi_cap: 100_000.0,
        },
    }))
}

pub async fn toggle_autopay(
    State(state): State<AppState>,
    Path(mandate_id): Path<String>,
    Json(req): Json<ToggleAutoPayRequest>,
) -> Result<Json<AutoPayMandateItem>, ApiError> {
    let conn = db::connect(&state.config.db_path)
        .map_err(|e| ApiError::internal(format!("Database connect error: {e}")))?;
    ensure_dashboard_tables_and_seed(&conn, DEMO_USER)
        .map_err(|e| ApiError::internal(format!("Seed error: {e}")))?;
    let ts = now_iso();
    let updated = conn
        .execute(
            "UPDATE autopay_mandates SET enabled = ?1, last_updated = ?2 WHERE mandate_id = ?3",
            params![if req.enabled { 1 } else { 0 }, ts, mandate_id],
        )
        .map_err(|e| ApiError::internal(format!("Update AutoPay error: {e}")))?;
    if updated == 0 {
        return Err(ApiError::not_found("NOT_FOUND", "AutoPay mandate not found"));
    }

    let item = conn
        .query_row(
            "SELECT mandate_id, merchant_name, merchant_vpa, category, max_amount, frequency, next_debit_date, enabled, last_updated
             FROM autopay_mandates WHERE mandate_id = ?1",
            params![mandate_id],
            |r| {
                Ok(AutoPayMandateItem {
                    mandate_id: r.get(0)?,
                    merchant_name: r.get(1)?,
                    merchant_vpa: r.get(2)?,
                    category: r.get(3)?,
                    max_amount: r.get(4)?,
                    frequency: r.get(5)?,
                    next_debit_date: r.get(6)?,
                    enabled: r.get::<_, i64>(7)? != 0,
                    last_updated: r.get(8)?,
                })
            },
        )
        .map_err(|e| ApiError::internal(format!("Fetch AutoPay error: {e}")))?;
    Ok(Json(item))
}

pub async fn create_support_ticket(
    State(state): State<AppState>,
    Json(req): Json<CreateTicketRequest>,
) -> Result<Json<SupportTicketItem>, ApiError> {
    if req.subject.trim().is_empty() || req.message.trim().is_empty() {
        return Err(ApiError::validation("subject and message are required"));
    }
    let user_id = req.user_id.unwrap_or_else(|| DEMO_USER.to_string());
    let conn = db::connect(&state.config.db_path)
        .map_err(|e| ApiError::internal(format!("Database connect error: {e}")))?;
    ensure_dashboard_tables_and_seed(&conn, &user_id)
        .map_err(|e| ApiError::internal(format!("Seed error: {e}")))?;

    let code: u32 = rand::Rng::gen_range(&mut rand::thread_rng(), 100_000..999_999);
    let ticket_id = format!("TKT-{code}");
    let channel = req.channel.unwrap_or_else(|| "HUMAN_CHAT".to_string());
    let ts = now_iso();
    let sla_hours = if req.category.to_uppercase().contains("FRAUD") { 4 } else { 24 };
    let sla_deadline = (now_ist() + ChronoDuration::hours(sla_hours)).to_rfc3339();

    conn.execute(
        "INSERT INTO support_tickets
         (ticket_id, user_id, txn_id, category, subject, message, status, channel, assigned_agent, sla_deadline, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'OPEN', ?7, NULL, ?8, ?9)",
        params![ticket_id, user_id, req.txn_id, req.category, req.subject, req.message, channel, sla_deadline, ts],
    )
    .map_err(|e| ApiError::internal(format!("Insert ticket error: {e}")))?;

    Ok(Json(SupportTicketItem {
        ticket_id,
        user_id,
        txn_id: req.txn_id,
        category: req.category,
        subject: req.subject,
        message: req.message,
        status: "OPEN".to_string(),
        channel,
        assigned_agent: None,
        sla_deadline,
        created_at: ts,
    }))
}

pub async fn admin_overview(
    State(state): State<AppState>,
) -> Result<Json<AdminOverviewResponse>, ApiError> {
    let conn = db::connect(&state.config.db_path)
        .map_err(|e| ApiError::internal(format!("Database connect error: {e}")))?;
    ensure_dashboard_tables_and_seed(&conn, DEMO_USER)
        .map_err(|e| ApiError::internal(format!("Seed error: {e}")))?;

    let live_transactions = fetch_transactions(&conn, None, 100)
        .map_err(|e| ApiError::internal(format!("Live txns query error: {e}")))?;

    let total_checked = live_transactions.len();
    let total_blocked = live_transactions.iter().filter(|t| t.decision == "BLOCK").count();
    let total_warned = live_transactions.iter().filter(|t| t.decision == "WARN").count();
    let total_passed = live_transactions.iter().filter(|t| t.decision == "PASS").count();
    let total_protected_amount: f64 = live_transactions
        .iter()
        .filter(|t| t.decision == "BLOCK" || t.decision == "WARN")
        .map(|t| t.amount)
        .sum();
    let avg_latency_ms = if total_checked > 0 {
        live_transactions.iter().map(|t| t.latency_ms as f64).sum::<f64>() / total_checked as f64
    } else {
        0.0
    };

    let mut signal_counts: HashMap<String, usize> = HashMap::new();
    for txn in &live_transactions {
        if txn.decision != "PASS" {
            *signal_counts.entry(txn.scam_type.clone()).or_insert(0) += 1;
        }
        if txn.on_active_call {
            *signal_counts.entry("active_call_coercion".to_string()).or_insert(0) += 1;
        }
        for g in &txn.guardrails {
            *signal_counts.entry(g.clone()).or_insert(0) += 1;
        }
    }
    let mut algorithm_breakdown: Vec<AlgorithmSignalCount> = signal_counts
        .into_iter()
        .map(|(signal, count)| AlgorithmSignalCount { signal, count })
        .collect();
    algorithm_breakdown.sort_by(|a, b| b.count.cmp(&a.count));

    let mut m_stmt = conn
        .prepare(
            "SELECT p.vpa, p.name, p.mule_flag, p.mule_reason, p.flagged_at,
                    (SELECT COUNT(*) FROM reports r WHERE r.payee_vpa = p.vpa) AS report_count
             FROM payees p
             ORDER BY p.mule_flag DESC, report_count DESC, p.vpa ASC",
        )
        .map_err(|e| ApiError::internal(format!("Mule query error: {e}")))?;
    let mule_watch: Vec<MuleWatchItem> = m_stmt
        .query_map([], |r| {
            Ok(MuleWatchItem {
                vpa: r.get(0)?,
                name: r.get(1)?,
                mule_flag: r.get::<_, i64>(2)? != 0,
                mule_reason: r.get(3)?,
                flagged_at: r.get(4)?,
                report_count: r.get(5)?,
            })
        })
        .map_err(|e| ApiError::internal(format!("Mule map error: {e}")))?
        .filter_map(Result::ok)
        .collect();

    let support_queue = fetch_tickets(&conn, None)
        .map_err(|e| ApiError::internal(format!("Support queue error: {e}")))?;

    let complaint_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM complaints", [], |r| r.get(0))
        .unwrap_or(0);

    Ok(Json(AdminOverviewResponse {
        total_checked,
        total_blocked,
        total_warned,
        total_passed,
        total_protected_amount,
        avg_latency_ms,
        live_transactions,
        mule_watch,
        algorithm_breakdown,
        support_queue,
        complaint_count,
    }))
}

pub async fn flag_payee(
    State(state): State<AppState>,
    Json(req): Json<FlagPayeeRequest>,
) -> Result<Json<MuleWatchItem>, ApiError> {
    let vpa = req.vpa.trim().to_lowercase();
    if vpa.is_empty() || !vpa.contains('@') {
        return Err(ApiError::validation("Valid UPI VPA (containing '@') is required"));
    }
    let conn = db::connect(&state.config.db_path)
        .map_err(|e| ApiError::internal(format!("Database connect error: {e}")))?;
    let ts = now_iso();
    let flagged_at = if req.mule_flag { Some(ts.clone()) } else { None };
    conn.execute(
        "INSERT INTO payees (vpa, name, mule_flag, mule_reason, flagged_at)
         VALUES (?1, ?2, ?3, ?4, ?5)
         ON CONFLICT(vpa) DO UPDATE SET
           name = COALESCE(excluded.name, payees.name),
           mule_flag = excluded.mule_flag,
           mule_reason = excluded.mule_reason,
           flagged_at = excluded.flagged_at",
        params![vpa, req.name, if req.mule_flag { 1 } else { 0 }, req.mule_reason, flagged_at],
    )
    .map_err(|e| ApiError::internal(format!("Flag payee error: {e}")))?;

    let report_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM reports WHERE payee_vpa = ?1", params![vpa], |r| r.get(0))
        .unwrap_or(0);

    Ok(Json(MuleWatchItem {
        vpa,
        name: req.name,
        mule_flag: req.mule_flag,
        mule_reason: req.mule_reason,
        flagged_at,
        report_count,
    }))
}

pub async fn update_ticket_status(
    State(state): State<AppState>,
    Path(ticket_id): Path<String>,
    Json(req): Json<UpdateTicketStatusRequest>,
) -> Result<Json<SupportTicketItem>, ApiError> {
    let conn = db::connect(&state.config.db_path)
        .map_err(|e| ApiError::internal(format!("Database connect error: {e}")))?;
    let updated = conn
        .execute(
            "UPDATE support_tickets SET status = ?1, assigned_agent = COALESCE(?2, assigned_agent) WHERE ticket_id = ?3",
            params![req.status, req.assigned_agent, ticket_id],
        )
        .map_err(|e| ApiError::internal(format!("Update ticket error: {e}")))?;
    if updated == 0 {
        return Err(ApiError::not_found("NOT_FOUND", "Support ticket not found"));
    }
    let item = conn
        .query_row(
            "SELECT ticket_id, user_id, txn_id, category, subject, message, status, channel, assigned_agent, sla_deadline, created_at
             FROM support_tickets WHERE ticket_id = ?1",
            params![ticket_id],
            |r| {
                Ok(SupportTicketItem {
                    ticket_id: r.get(0)?,
                    user_id: r.get(1)?,
                    txn_id: r.get(2)?,
                    category: r.get(3)?,
                    subject: r.get(4)?,
                    message: r.get(5)?,
                    status: r.get(6)?,
                    channel: r.get(7)?,
                    assigned_agent: r.get(8)?,
                    sla_deadline: r.get(9)?,
                    created_at: r.get(10)?,
                })
            },
        )
        .map_err(|e| ApiError::internal(format!("Fetch ticket error: {e}")))?;
    Ok(Json(item))
}
