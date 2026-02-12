const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function parseDateKey(dateKey) {
  if (typeof dateKey !== "string" || !DATE_KEY_REGEX.test(dateKey)) {
    return null;
  }
  const [year, month, day] = dateKey.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

function formatDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDays(date, days) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

export function toDateKey(input = new Date()) {
  if (input instanceof Date && !Number.isNaN(input.getTime())) {
    return formatDateKey(input);
  }
  if (typeof input === "string") {
    if (DATE_KEY_REGEX.test(input)) return input;
    const parsed = new Date(input);
    if (!Number.isNaN(parsed.getTime())) return formatDateKey(parsed);
  }
  return formatDateKey(new Date());
}

export function todayKey() {
  return toDateKey(new Date());
}

export function sumEntries(entries = []) {
  if (!Array.isArray(entries)) return 0;
  return round2(
    entries.reduce((sum, item) => {
      const amt = Number(item?.amt);
      return Number.isFinite(amt) ? sum + amt : sum;
    }, 0)
  );
}

export function computeDayTotals(day, dailyCap) {
  const incomeTotalToday = sumEntries(day?.incomes || []);
  const spentToday = sumEntries(day?.expenses || []);
  const balanceToday = round2(incomeTotalToday - spentToday);

  let leftToSpendToday = null;
  const cap = Number(dailyCap);
  if (Number.isFinite(cap) && cap > 0) {
    leftToSpendToday = round2(cap - spentToday);
  }

  return {
    incomeTotalToday,
    spentToday,
    balanceToday,
    leftToSpendToday,
  };
}

export function getWeekRange(inputDate) {
  const baseDate = parseDateKey(toDateKey(inputDate)) || new Date();
  const dayOfWeek = baseDate.getDay();
  const offsetToMonday = (dayOfWeek + 6) % 7;
  const start = addDays(baseDate, -offsetToMonday);
  const end = addDays(start, 6);
  return {
    start: toDateKey(start),
    end: toDateKey(end),
  };
}

export function getMonthRange(inputDate) {
  const baseDate = parseDateKey(toDateKey(inputDate)) || new Date();
  const start = new Date(baseDate.getFullYear(), baseDate.getMonth(), 1);
  const end = new Date(baseDate.getFullYear(), baseDate.getMonth() + 1, 0);
  return {
    start: toDateKey(start),
    end: toDateKey(end),
  };
}

export function getYearRange(inputDate) {
  const baseDate = parseDateKey(toDateKey(inputDate)) || new Date();
  const start = new Date(baseDate.getFullYear(), 0, 1);
  const end = new Date(baseDate.getFullYear(), 11, 31);
  return {
    start: toDateKey(start),
    end: toDateKey(end),
  };
}

export function listDateKeys(startDate, endDate) {
  const start = parseDateKey(toDateKey(startDate));
  const end = parseDateKey(toDateKey(endDate));
  if (!start || !end || start > end) return [];

  const keys = [];
  let cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  while (cursor <= end) {
    keys.push(toDateKey(cursor));
    cursor = addDays(cursor, 1);
  }
  return keys;
}

export function getRangeTotals(days, startDate, endDate) {
  const rows = [];
  const keys = listDateKeys(startDate, endDate);

  for (const key of keys) {
    const day = days?.[key] || { incomes: [], expenses: [] };
    const income = sumEntries(day.incomes);
    const spent = sumEntries(day.expenses);
    rows.push({
      date: key,
      income: round2(income),
      spent: round2(spent),
      balance: round2(income - spent),
    });
  }

  const totalIncome = round2(rows.reduce((sum, row) => sum + row.income, 0));
  const totalSpent = round2(rows.reduce((sum, row) => sum + row.spent, 0));
  const netBalance = round2(totalIncome - totalSpent);

  return {
    totalIncome,
    totalSpent,
    netBalance,
    rows,
  };
}

export function resolveSummaryRange(mode, pickDate) {
  const base = toDateKey(pickDate || todayKey());
  if (mode === "thisWeek") return getWeekRange(todayKey());
  if (mode === "thisMonth") return getMonthRange(todayKey());
  if (mode === "pickWeek") return getWeekRange(base);
  if (mode === "pickMonth") return getMonthRange(base);
  return getWeekRange(todayKey());
}

export function formatMoney(value, currency = "THB") {
  if (value == null) return "—";
  return new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}
