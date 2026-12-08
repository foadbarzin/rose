const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

function error(message, status = 400, code = "invalid_request") {
  return json({ ok: false, error: code, message }, status);
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function validIsoDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function validFiscalYear(value) {
  return typeof value === "string" && /^14\d{2}$/.test(value);
}

function validText(value, max = 250) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= max;
}

function validMoney(value) {
  return Number.isSafeInteger(value) && value > 0;
}

async function readJson(request) {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 64 * 1024) throw new Error("حجم درخواست بیش از حد مجاز است.");
  const body = await request.json();
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("ساختار درخواست نامعتبر است.");
  return body;
}

async function requireAuth(request, env) {
  if (!env.ROSE_API_TOKEN) return { ok: false, response: error("کلید امنیتی سرور تنظیم نشده است.", 503, "server_not_configured") };
  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!safeEqual(token, env.ROSE_API_TOKEN)) return { ok: false, response: error("دسترسی مجاز نیست.", 401, "unauthorized") };
  return { ok: true };
}

async function audit(env, action, entityType, entityId, details = {}) {
  await env.DB.prepare(
    "INSERT INTO audit_log (id, action, entity_type, entity_id, details_json) VALUES (?, ?, ?, ?, ?)"
  ).bind(crypto.randomUUID(), action, entityType, entityId, JSON.stringify(details)).run();
}

async function listAccounts(env) {
  const result = await env.DB.prepare(
    `SELECT a.id, a.code, a.name, a.account_type, a.parent_id, a.is_active,
      (SELECT COUNT(*) FROM accounts c WHERE c.parent_id = a.id) AS child_count
     FROM accounts a ORDER BY a.code`
  ).all();
  return json({ ok: true, data: result.results || [] });
}

async function createAccount(request, env) {
  let body;
  try { body = await readJson(request); } catch (e) { return error(e.message); }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const type = body.account_type;
  const parentId = body.parent_id || null;
  const allowedTypes = ["asset", "liability", "equity", "income", "expense"];
  if (!validText(name, 120)) return error("نام حساب باید بین ۱ تا ۱۲۰ نویسه باشد.");
  if (!allowedTypes.includes(type)) return error("نوع حساب نامعتبر است.");

  let parent = null;
  if (parentId) {
    parent = await env.DB.prepare("SELECT id, code, account_type FROM accounts WHERE id = ? AND is_active = 1").bind(parentId).first();
    if (!parent) return error("حساب مادر پیدا نشد یا غیرفعال است.", 404, "parent_not_found");
    if (parent.account_type !== type) return error("نوع حساب زیرمجموعه باید با حساب مادر یکسان باشد.");
    const depth = await env.DB.prepare(
      `WITH RECURSIVE ancestors(id, parent_id, depth) AS (
        SELECT id, parent_id, 1 FROM accounts WHERE id = ?
        UNION ALL
        SELECT a.id, a.parent_id, ancestors.depth + 1
        FROM accounts a JOIN ancestors ON a.id = ancestors.parent_id
      ) SELECT MAX(depth) AS depth FROM ancestors`
    ).bind(parentId).first();
    if ((depth?.depth || 0) >= 3) return error("حداکثر سطح حسابداری سه سطح است.");
  }

  const parentKey = parentId || "ROOT";
  const seq = await env.DB.prepare(
    `INSERT INTO account_code_sequences(parent_key, next_value) VALUES (?, 1)
     ON CONFLICT(parent_key) DO UPDATE SET next_value = next_value + 1
     RETURNING next_value`
  ).bind(parentKey).first();
  if (!seq || seq.next_value > 99) return error("ظرفیت شماره‌گذاری این گروه حساب تکمیل شده است.", 409, "account_code_exhausted");

  const segment = String(seq.next_value).padStart(2, "0");
  const code = (parent ? parent.code : "") + segment;
  const id = crypto.randomUUID();
  try {
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO accounts (id, code, name, account_type, parent_id) VALUES (?, ?, ?, ?, ?)"
      ).bind(id, code, name, type, parentId),
      env.DB.prepare(
        "INSERT INTO audit_log (id, action, entity_type, entity_id, details_json) VALUES (?, ?, ?, ?, ?)"
      ).bind(crypto.randomUUID(), "account.created", "account", id, JSON.stringify({ code, name, account_type: type, parent_id: parentId }))
    ]);
    return json({ ok: true, data: { id, code, name, account_type: type, parent_id: parentId } }, 201);
  } catch (e) {
    return error("ثبت حساب انجام نشد؛ اطلاعات ورودی یا کد حساب را بررسی کنید.", 409, "account_conflict");
  }
}

async function listJournals(url, env) {
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 50), 1), 100);
  const offset = Math.max(Number(url.searchParams.get("offset") || 0), 0);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  if (from && !validIsoDate(from)) return error("تاریخ شروع باید به شکل میلادی YYYY-MM-DD باشد.");
  if (to && !validIsoDate(to)) return error("تاریخ پایان باید به شکل میلادی YYYY-MM-DD باشد.");
  if (from && to && from > to) return error("تاریخ شروع نمی‌تواند بعد از تاریخ پایان باشد.");
  const result = await env.DB.prepare(
    `SELECT j.id, j.document_no, j.entry_date, j.fiscal_year, j.description, j.created_at,
      COALESCE(SUM(l.debit_rial), 0) AS total_debit,
      COALESCE(SUM(l.credit_rial), 0) AS total_credit
     FROM journal_entries j JOIN journal_lines l ON l.journal_entry_id = j.id
     WHERE (? IS NULL OR j.entry_date >= ?) AND (? IS NULL OR j.entry_date <= ?)
     GROUP BY j.id ORDER BY j.entry_date DESC, j.document_no DESC LIMIT ? OFFSET ?`
  ).bind(from, from, to, to, limit, offset).all();
  return json({ ok: true, data: result.results || [], pagination: { limit, offset } });
}

async function createJournal(request, env) {
  let body;
  try { body = await readJson(request); } catch (e) { return error(e.message); }
  if (!validIsoDate(body.entry_date)) return error("تاریخ سند باید به شکل میلادی YYYY-MM-DD ارسال شود.");
  if (!validFiscalYear(body.fiscal_year)) return error("سال مالی باید به شکل شمسی چهاررقمی و از ۱۴۰۰ تا ۱۴۹۹ باشد.");
  if (!validText(body.description, 500)) return error("شرح سند الزامی است و حداکثر ۵۰۰ نویسه دارد.");
  if (!Array.isArray(body.lines) || body.lines.length < 2 || body.lines.length > 100) return error("سند باید حداقل دو و حداکثر صد ردیف داشته باشد.");

  let debitTotal = 0;
  let creditTotal = 0;
  const normalized = [];
  for (const [index, line] of body.lines.entries()) {
    if (!line || typeof line.account_id !== "string") return error(`حساب ردیف ${index + 1} نامعتبر است.`);
    const debit = line.debit_rial === undefined ? 0 : line.debit_rial;
    const credit = line.credit_rial === undefined ? 0 : line.credit_rial;
    if (!Number.isSafeInteger(debit) || debit < 0 || !Number.isSafeInteger(credit) || credit < 0) return error(`مبلغ ردیف ${index + 1} باید عدد صحیح ریالی باشد.`);
    if ((debit > 0) === (credit > 0)) return error(`در ردیف ${index + 1} دقیقاً یکی از بدهکار یا بستانکار باید مثبت باشد.`);
    if (!validMoney(debit || credit)) return error(`مبلغ ردیف ${index + 1} باید بیشتر از صفر باشد.`);
    debitTotal += debit;
    creditTotal += credit;
    if (!Number.isSafeInteger(debitTotal) || !Number.isSafeInteger(creditTotal)) return error("جمع مبالغ از محدوده مجاز بیشتر است.");
    normalized.push({ account_id: line.account_id, debit, credit, description: validText(line.description || "", 250) ? line.description.trim() : null });
  }
  if (debitTotal !== creditTotal) return error("سند تراز نیست؛ جمع بدهکار و بستانکار باید برابر باشد.", 422, "unbalanced_journal");

  const ids = [...new Set(normalized.map(x => x.account_id))];
  const placeholders = ids.map(() => "?").join(",");
  const accounts = await env.DB.prepare(
    `SELECT id, code, name, is_active,
      (SELECT COUNT(*) FROM accounts c WHERE c.parent_id = accounts.id) AS child_count
     FROM accounts WHERE id IN (${placeholders})`
  ).bind(...ids).all();
  const accountMap = new Map((accounts.results || []).map(a => [a.id, a]));
  for (const line of normalized) {
    const account = accountMap.get(line.account_id);
    if (!account || !account.is_active) return error("یکی از حساب‌های سند وجود ندارد یا غیرفعال است.", 422, "invalid_account");
    if (account.child_count > 0) return error("ثبت سند فقط روی حساب‌های تفصیلی (بدون زیرمجموعه) مجاز است.", 422, "non_leaf_account");
  }

  const sequenceKey = `JV-${body.fiscal_year}`;
  const sequence = await env.DB.prepare(
    `INSERT INTO document_sequences(sequence_key, next_value) VALUES (?, 1)
     ON CONFLICT(sequence_key) DO UPDATE SET next_value = next_value + 1
     RETURNING next_value`
  ).bind(sequenceKey).first();
  const documentNo = `JV-${body.fiscal_year}-${String(sequence.next_value).padStart(6, "0")}`;
  const entryId = crypto.randomUUID();
  const statements = [
    env.DB.prepare(
      "INSERT INTO journal_entries (id, document_no, entry_date, fiscal_year, description) VALUES (?, ?, ?, ?, ?)"
    ).bind(entryId, documentNo, body.entry_date, body.fiscal_year, body.description.trim())
  ];
  normalized.forEach((line, index) => {
    statements.push(env.DB.prepare(
      "INSERT INTO journal_lines (id, journal_entry_id, line_no, account_id, description, debit_rial, credit_rial) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).bind(crypto.randomUUID(), entryId, index + 1, line.account_id, line.description, line.debit, line.credit));
  });
  statements.push(env.DB.prepare(
    "INSERT INTO audit_log (id, action, entity_type, entity_id, details_json) VALUES (?, ?, ?, ?, ?)"
  ).bind(crypto.randomUUID(), "journal.posted", "journal_entry", entryId, JSON.stringify({ document_no: documentNo, debit_total: debitTotal, credit_total: creditTotal })));

  try {
    await env.DB.batch(statements);
    return json({ ok: true, data: { id: entryId, document_no: documentNo, entry_date: body.entry_date, fiscal_year: body.fiscal_year, debit_total: debitTotal, credit_total: creditTotal, status: "posted" } }, 201);
  } catch (e) {
    return error("ثبت سند انجام نشد؛ عملیات پایگاه داده را بررسی کنید.", 409, "journal_conflict");
  }
}

async function trialBalance(url, env) {
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  if (from && !validIsoDate(from)) return error("تاریخ شروع نامعتبر است.");
  if (to && !validIsoDate(to)) return error("تاریخ پایان نامعتبر است.");
  if (from && to && from > to) return error("بازه تاریخ نامعتبر است.");
  const result = await env.DB.prepare(
    `SELECT a.id, a.code, a.name, a.account_type,
      COALESCE((SELECT SUM(l.debit_rial) FROM journal_lines l
        JOIN journal_entries j ON j.id = l.journal_entry_id
        WHERE l.account_id = a.id AND (? IS NULL OR j.entry_date >= ?) AND (? IS NULL OR j.entry_date <= ?)), 0) AS debit_rial,
      COALESCE((SELECT SUM(l.credit_rial) FROM journal_lines l
        JOIN journal_entries j ON j.id = l.journal_entry_id
        WHERE l.account_id = a.id AND (? IS NULL OR j.entry_date >= ?) AND (? IS NULL OR j.entry_date <= ?)), 0) AS credit_rial
     FROM accounts a
     WHERE a.is_active = 1
       AND NOT EXISTS (SELECT 1 FROM accounts child WHERE child.parent_id = a.id)
     ORDER BY a.code`
  ).bind(from, from, to, to, from, from, to, to).all();
  const data = (result.results || []).map(row => ({
    ...row,
    balance_rial: row.debit_rial - row.credit_rial
  }));
  const totals = data.reduce((acc, row) => {
    acc.debit_rial += row.debit_rial;
    acc.credit_rial += row.credit_rial;
    return acc;
  }, { debit_rial: 0, credit_rial: 0 });
  return json({ ok: true, data, totals, balanced: totals.debit_rial === totals.credit_rial });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: {
          "access-control-allow-methods": "GET, POST, OPTIONS",
          "access-control-allow-headers": "content-type, authorization"
        }});
      }
      if (url.pathname === "/api/health" && request.method === "GET") {
        let database = "not_configured";
        if (env.DB) {
          try { await env.DB.prepare("SELECT 1 AS ok").first(); database = "connected"; }
          catch { database = "error"; }
        }
        return json({ ok: true, application: "Rose Finance", version: "0.2.0", currency: "IRR", calendar: "jalali-display", database });
      }
      if (!env.DB) return error("پایگاه داده متصل نیست.", 503, "database_not_configured");
      const auth = await requireAuth(request, env);
      if (!auth.ok) return auth.response;

      try {
        if (url.pathname === "/api/accounts" && request.method === "GET") return await listAccounts(env);
        if (url.pathname === "/api/accounts" && request.method === "POST") return await createAccount(request, env);
        if (url.pathname === "/api/journals" && request.method === "GET") return await listJournals(url, env);
        if (url.pathname === "/api/journals" && request.method === "POST") return await createJournal(request, env);
        if (url.pathname === "/api/reports/trial-balance" && request.method === "GET") return await trialBalance(url, env);
        return error("مسیر یا روش درخواست پیدا نشد.", 404, "not_found");
      } catch {
        return error("خطای داخلی سرور رخ داد.", 500, "internal_error");
      }
    }

    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response("Rose Finance - assets are not configured", { status: 503 });
  }
};
