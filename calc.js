const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_KEY_REGEX = /^\d{4}-\d{2}$/;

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

function monthKeyFromDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function parseMonthKey(monthKey) {
  if (typeof monthKey !== "string" || !MONTH_KEY_REGEX.test(monthKey)) return null;
  const [year, month] = monthKey.split("-").map(Number);
  const parsed = new Date(year, month - 1, 1);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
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

export function toMonthKey(input = new Date()) {
  if (input instanceof Date && !Number.isNaN(input.getTime())) {
    return monthKeyFromDate(input);
  }
  if (typeof input === "string") {
    if (MONTH_KEY_REGEX.test(input)) return input;
    if (DATE_KEY_REGEX.test(input)) {
      const parsed = parseDateKey(input);
      if (parsed) return monthKeyFromDate(parsed);
    }
    const parsed = new Date(input);
    if (!Number.isNaN(parsed.getTime())) return monthKeyFromDate(parsed);
  }
  return monthKeyFromDate(new Date());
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

function sumIncomeAlloc(entries = [], jar) {
  if (!Array.isArray(entries)) return 0;
  return round2(
    entries.reduce((sum, item) => {
      const amt = Number(item?.alloc?.[jar]);
      return Number.isFinite(amt) ? sum + amt : sum;
    }, 0)
  );
}

function sumExpensesByJar(entries = [], jar) {
  if (!Array.isArray(entries)) return 0;
  return round2(
    entries.reduce((sum, item) => {
      const amt = Number(item?.amt);
      if (!Number.isFinite(amt) || item?.jar !== jar) return sum;
      return sum + amt;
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

export function getMonthRangeByMonthKey(monthKey) {
  const parsed = parseMonthKey(toMonthKey(monthKey)) || new Date();
  const start = new Date(parsed.getFullYear(), parsed.getMonth(), 1);
  const end = new Date(parsed.getFullYear(), parsed.getMonth() + 1, 0);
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
  const details = getRangeDetails(days, startDate, endDate);
  return {
    totalIncome: details.totalIncome,
    totalSpent: details.totalSpent,
    netBalance: details.netBalance,
    rows: details.rows,
  };
}

export function getRangeDetails(days, startDate, endDate) {
  const rows = [];
  const jarRows = [];
  const keys = listDateKeys(startDate, endDate);

  for (const key of keys) {
    const day = days?.[key] || { incomes: [], expenses: [] };
    const income = sumEntries(day.incomes);
    const spent = sumEntries(day.expenses);
    const allocatedNeed = sumIncomeAlloc(day.incomes, "need");
    const allocatedFuture = sumIncomeAlloc(day.incomes, "future");
    const allocatedFun = sumIncomeAlloc(day.incomes, "fun");
    const spentNeed = sumExpensesByJar(day.expenses, "need");
    const spentFuture = sumExpensesByJar(day.expenses, "future");
    const spentFun = sumExpensesByJar(day.expenses, "fun");

    rows.push({
      date: key,
      income: round2(income),
      spent: round2(spent),
      balance: round2(income - spent),
    });

    jarRows.push({
      date: key,
      allocated: {
        need: allocatedNeed,
        future: allocatedFuture,
        fun: allocatedFun,
      },
      spent: {
        need: spentNeed,
        future: spentFuture,
        fun: spentFun,
      },
      balance: {
        need: round2(allocatedNeed - spentNeed),
        future: round2(allocatedFuture - spentFuture),
        fun: round2(allocatedFun - spentFun),
      },
    });
  }

  const totalIncome = round2(rows.reduce((sum, row) => sum + row.income, 0));
  const totalSpent = round2(rows.reduce((sum, row) => sum + row.spent, 0));
  const netBalance = round2(totalIncome - totalSpent);

  const jarTotals = jarRows.reduce(
    (acc, row) => {
      acc.allocated.need = round2(acc.allocated.need + row.allocated.need);
      acc.allocated.future = round2(acc.allocated.future + row.allocated.future);
      acc.allocated.fun = round2(acc.allocated.fun + row.allocated.fun);
      acc.spent.need = round2(acc.spent.need + row.spent.need);
      acc.spent.future = round2(acc.spent.future + row.spent.future);
      acc.spent.fun = round2(acc.spent.fun + row.spent.fun);
      return acc;
    },
    {
      allocated: { need: 0, future: 0, fun: 0 },
      spent: { need: 0, future: 0, fun: 0 },
    }
  );
  jarTotals.balance = {
    need: round2(jarTotals.allocated.need - jarTotals.spent.need),
    future: round2(jarTotals.allocated.future - jarTotals.spent.future),
    fun: round2(jarTotals.allocated.fun - jarTotals.spent.fun),
  };

  return {
    totalIncome,
    totalSpent,
    netBalance,
    rows,
    jarRows,
    jarTotals,
  };
}

export function getAllTimeJarBalances(days) {
  const keys = Object.keys(days || {}).filter((dateKey) => DATE_KEY_REGEX.test(dateKey)).sort();
  if (!keys.length) {
    return { need: 0, future: 0, fun: 0 };
  }
  const details = getRangeDetails(days, keys[0], keys[keys.length - 1]);
  return details.jarTotals.balance;
}

export function resolveSummaryRange(mode, pickDate) {
  const base = toDateKey(pickDate || todayKey());
  if (mode === "thisWeek") return getWeekRange(todayKey());
  if (mode === "thisMonth") return getMonthRange(todayKey());
  if (mode === "pickWeek") return getWeekRange(base);
  if (mode === "pickMonth") return getMonthRange(base);
  return getWeekRange(todayKey());
}

export function getMonthlySavingProgress(days, monthKey, monthlyGoal, nowDateKey = todayKey()) {
  const selectedMonthKey = toMonthKey(monthKey);
  const nowMonthKey = toMonthKey(nowDateKey);
  const monthRange = getMonthRangeByMonthKey(selectedMonthKey);
  const details = getRangeDetails(days, monthRange.start, monthRange.end);

  const goal = round2(Number(monthlyGoal));
  const safeGoal = Number.isFinite(goal) && goal > 0 ? goal : 0;
  const futureSaved = round2(details.jarTotals.balance.future);
  const savedSoFar = futureSaved;
  const remaining = safeGoal > 0 ? round2(Math.max(0, safeGoal - Math.max(0, savedSoFar))) : null;
  const progressPct = safeGoal > 0 ? round2(Math.max(0, Math.min(100, (savedSoFar / safeGoal) * 100))) : null;

  const monthStart = parseDateKey(monthRange.start);
  const monthEnd = parseDateKey(monthRange.end);
  const nowDate = parseDateKey(toDateKey(nowDateKey));

  const daysInMonth = monthStart && monthEnd ? listDateKeys(monthRange.start, monthRange.end).length : 0;
  let elapsedDays = 0;
  let daysLeft = daysInMonth;
  if (selectedMonthKey === nowMonthKey && monthStart && nowDate) {
    elapsedDays = Math.max(0, Math.min(daysInMonth, nowDate.getDate()));
    daysLeft = Math.max(0, daysInMonth - elapsedDays);
  } else if (selectedMonthKey < nowMonthKey) {
    elapsedDays = daysInMonth;
    daysLeft = 0;
  } else {
    elapsedDays = 0;
    daysLeft = daysInMonth;
  }

  const expectedByToday = safeGoal > 0 && daysInMonth > 0 ? round2((safeGoal * elapsedDays) / daysInMonth) : null;
  const requiredPerDay = remaining != null && daysLeft > 0 ? round2(remaining / daysLeft) : null;

  let status = "no-goal";
  if (safeGoal > 0) {
    if (savedSoFar >= safeGoal) status = "done";
    else if ((expectedByToday ?? 0) <= savedSoFar) status = "on-track";
    else status = "behind";
  }

  return {
    monthKey: selectedMonthKey,
    monthRange,
    totals: details,
    monthlyGoal: safeGoal,
    savedSoFar,
    futureSaved,
    remaining,
    progressPct,
    expectedByToday,
    requiredPerDay,
    daysInMonth,
    daysLeft,
    status,
  };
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
