const SETTINGS_KEY = "kong-ngoen:v1:settings";
const DAYS_KEY = "kong-ngoen:v1:days";
const META_KEY = "kong-ngoen:v1:meta";

const LEGACY_DAY_KEYS = ["lvl1_sum_days", "lvl1_sep_days", "lvl1_days_v1"];
const LEGACY_SETTINGS_KEYS = ["lvl1_sum_settings", "lvl1_sep_settings", "lvl1_settings_v1"];

const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const SCHEMA_VERSION = 2;
const JAR_KEYS = Object.freeze(["need", "future", "fun"]);

const DEFAULT_SETTINGS = Object.freeze({
  dailyCap: 0,
  monthlyGoal: 0,
  jars: {
    need: 50,
    future: 30,
    fun: 20,
  },
  currency: "THB",
});

let stateCache = null;

function deepClone(value) {
  if (typeof structuredClone === "function") {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value));
}

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function toNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function safeParse(raw, fallback = null) {
  if (raw == null) return fallback;
  try {
    return JSON.parse(raw);
  } catch (_error) {
    return fallback;
  }
}

function nowIso() {
  return new Date().toISOString();
}

function id(prefix = "id") {
  const partA = Date.now().toString(36);
  const partB = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${partA}-${partB}`;
}

function isObject(value) {
  return value != null && typeof value === "object" && !Array.isArray(value);
}

function normalizeJarKey(value, fallback = "need") {
  const key = typeof value === "string" ? value.trim().toLowerCase() : "";
  return JAR_KEYS.includes(key) ? key : fallback;
}

function normalizeJarsPercent(rawJars) {
  const jars = {
    need: toNumber(rawJars?.need),
    future: toNumber(rawJars?.future),
    fun: toNumber(rawJars?.fun),
  };
  const total = jars.need + jars.future + jars.fun;
  if (!Number.isFinite(total) || total <= 0) {
    return { need: 100, future: 0, fun: 0 };
  }
  return {
    need: (jars.need / total) * 100,
    future: (jars.future / total) * 100,
    fun: (jars.fun / total) * 100,
  };
}

function allocateByPercent(amount, jarsPercent) {
  const amt = round2(toNumber(amount));
  if (amt <= 0) {
    return { need: 0, future: 0, fun: 0 };
  }
  const normalizedPercent = normalizeJarsPercent(jarsPercent);
  const need = round2((amt * normalizedPercent.need) / 100);
  const future = round2((amt * normalizedPercent.future) / 100);
  const fun = round2(amt - need - future);
  return {
    need,
    future,
    fun: fun >= 0 ? fun : 0,
  };
}

function normalizeAlloc(rawAlloc, amount, fallbackJarsPercent) {
  const amt = round2(toNumber(amount));
  if (amt <= 0) {
    return { need: 0, future: 0, fun: 0 };
  }

  if (isObject(rawAlloc)) {
    const draft = {
      need: Math.max(0, round2(toNumber(rawAlloc.need))),
      future: Math.max(0, round2(toNumber(rawAlloc.future))),
      fun: Math.max(0, round2(toNumber(rawAlloc.fun))),
    };
    const total = round2(draft.need + draft.future + draft.fun);
    if (total > 0) {
      if (Math.abs(total - amt) <= 0.02) {
        const adjustedFun = round2(amt - draft.need - draft.future);
        return { need: draft.need, future: draft.future, fun: adjustedFun >= 0 ? adjustedFun : 0 };
      }
      const scale = amt / total;
      const need = round2(draft.need * scale);
      const future = round2(draft.future * scale);
      const fun = round2(amt - need - future);
      return { need, future, fun: fun >= 0 ? fun : 0 };
    }
  }

  return allocateByPercent(amt, fallbackJarsPercent);
}

function dateKeyFromDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function normalizeDateKey(input) {
  if (input instanceof Date && !Number.isNaN(input.getTime())) {
    return dateKeyFromDate(input);
  }
  if (typeof input === "string") {
    if (DATE_KEY_REGEX.test(input)) return input;
    const parsed = new Date(input);
    if (!Number.isNaN(parsed.getTime())) {
      return dateKeyFromDate(parsed);
    }
  }
  return dateKeyFromDate(new Date());
}

function normalizeMeta(raw) {
  const updatedAt = isObject(raw) && typeof raw.updatedAt === "string" ? raw.updatedAt : nowIso();
  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt,
  };
}

function normalizeSettings(raw) {
  const settings = deepClone(DEFAULT_SETTINGS);
  if (!isObject(raw)) return settings;

  const dailyCap = toNumber(raw.dailyCap);
  settings.dailyCap = dailyCap > 0 ? round2(dailyCap) : 0;
  const monthlyGoal = toNumber(raw.monthlyGoal);
  settings.monthlyGoal = monthlyGoal > 0 ? round2(monthlyGoal) : 0;

  const jarsSource = isObject(raw.jars) ? raw.jars : raw;
  const jarNeed = toNumber(jarsSource.need);
  const jarFuture = toNumber(jarsSource.future);
  const jarFun = toNumber(jarsSource.fun);

  settings.jars.need = jarNeed >= 0 ? round2(jarNeed) : DEFAULT_SETTINGS.jars.need;
  settings.jars.future = jarFuture >= 0 ? round2(jarFuture) : DEFAULT_SETTINGS.jars.future;
  settings.jars.fun = jarFun >= 0 ? round2(jarFun) : DEFAULT_SETTINGS.jars.fun;

  settings.currency = typeof raw.currency === "string" && raw.currency.trim() ? raw.currency : "THB";
  return settings;
}

function normalizeIncomeEntry(rawEntry, fallbackJarsPercent = DEFAULT_SETTINGS.jars) {
  if (rawEntry == null) return null;
  if (typeof rawEntry === "number") {
    const amt = round2(toNumber(rawEntry));
    if (amt <= 0) return null;
    return {
      id: id("migrated-income"),
      time: "",
      name: "(migrated)",
      amt,
      alloc: normalizeAlloc(null, amt, fallbackJarsPercent),
    };
  }

  if (!isObject(rawEntry)) return null;

  const amt = round2(toNumber(rawEntry.amt ?? rawEntry.amount ?? rawEntry.value));
  if (amt <= 0) return null;

  return {
    id: typeof rawEntry.id === "string" && rawEntry.id.trim() ? rawEntry.id : id("income"),
    time: typeof rawEntry.time === "string" ? rawEntry.time : "",
    name: typeof rawEntry.name === "string" ? rawEntry.name : "",
    amt,
    alloc: normalizeAlloc(rawEntry.alloc, amt, fallbackJarsPercent),
  };
}

function normalizeExpenseEntry(rawEntry) {
  if (rawEntry == null) return null;
  if (typeof rawEntry === "number") {
    const amt = round2(toNumber(rawEntry));
    if (amt <= 0) return null;
    return {
      id: id("migrated-expense"),
      time: "",
      name: "(migrated)",
      amt,
      jar: "need",
    };
  }

  if (!isObject(rawEntry)) return null;

  const amt = round2(toNumber(rawEntry.amt ?? rawEntry.amount ?? rawEntry.value));
  if (amt <= 0) return null;

  const nameValue = typeof rawEntry.name === "string" && rawEntry.name.trim() ? rawEntry.name.trim() : "(migrated)";
  return {
    id: typeof rawEntry.id === "string" && rawEntry.id.trim() ? rawEntry.id : id("expense"),
    time: typeof rawEntry.time === "string" ? rawEntry.time : "",
    name: nameValue,
    amt,
    jar: normalizeJarKey(rawEntry.jar ?? rawEntry.sourceJar ?? rawEntry.fromJar, "need"),
  };
}

function collectLegacyIncome(rawDay, fallbackJarsPercent) {
  const result = [];
  if (!isObject(rawDay)) return result;

  const sources = [];
  if (Array.isArray(rawDay.incomes)) sources.push(...rawDay.incomes);
  if (Array.isArray(rawDay.incomeEntries)) sources.push(...rawDay.incomeEntries);

  if (Array.isArray(rawDay.income)) {
    sources.push(...rawDay.income);
  } else if (rawDay.income != null) {
    sources.push(rawDay.income);
  }

  for (const item of sources) {
    const normalized = normalizeIncomeEntry(item, fallbackJarsPercent);
    if (normalized) result.push(normalized);
  }

  return result;
}

function collectLegacyExpense(rawDay) {
  const result = [];
  if (!isObject(rawDay)) return result;

  const sources = [];
  if (Array.isArray(rawDay.expenses)) sources.push(...rawDay.expenses);

  if (Array.isArray(rawDay.expense)) {
    sources.push(...rawDay.expense);
  } else if (rawDay.expense != null) {
    sources.push(rawDay.expense);
  }

  for (const item of sources) {
    const normalized = normalizeExpenseEntry(item);
    if (normalized) result.push(normalized);
  }

  return result;
}

function normalizeDayRecord(rawDay, fallbackJarsPercent) {
  return {
    incomes: collectLegacyIncome(rawDay, fallbackJarsPercent),
    expenses: collectLegacyExpense(rawDay),
  };
}

function normalizeDays(rawDays, fallbackJarsPercent = DEFAULT_SETTINGS.jars) {
  const out = {};
  if (!rawDays) return out;

  if (Array.isArray(rawDays)) {
    for (const item of rawDays) {
      if (!isObject(item)) continue;
      const keyCandidate = item.date ?? item.day ?? item.dateKey;
      if (typeof keyCandidate !== "string") continue;
      const dateKey = normalizeDateKey(keyCandidate);
      out[dateKey] = normalizeDayRecord(item, fallbackJarsPercent);
    }
    return out;
  }

  if (!isObject(rawDays)) return out;

  for (const [dateKey, dayValue] of Object.entries(rawDays)) {
    if (!DATE_KEY_REGEX.test(dateKey)) continue;
    out[dateKey] = normalizeDayRecord(dayValue, fallbackJarsPercent);
  }
  return out;
}

function mergeUniqueEntries(baseEntries, incomingEntries, prefix) {
  const merged = [...baseEntries];
  const used = new Set(merged.map((entry) => entry.id));

  for (const entry of incomingEntries) {
    let nextId = entry.id;
    if (!nextId || used.has(nextId)) {
      nextId = id(prefix);
      while (used.has(nextId)) {
        nextId = id(prefix);
      }
    }
    used.add(nextId);
    merged.push({ ...entry, id: nextId });
  }
  return merged;
}

function mergeDays(baseDays, incomingDays) {
  const merged = deepClone(baseDays);
  for (const [dateKey, incomingDay] of Object.entries(incomingDays)) {
    if (!merged[dateKey]) {
      merged[dateKey] = deepClone(incomingDay);
      continue;
    }

    merged[dateKey] = {
      incomes: mergeUniqueEntries(merged[dateKey].incomes, incomingDay.incomes, "income"),
      expenses: mergeUniqueEntries(merged[dateKey].expenses, incomingDay.expenses, "expense"),
    };
  }
  return merged;
}

function mergeSettings(baseSettings, incomingSettings) {
  const merged = deepClone(baseSettings);
  if (incomingSettings.dailyCap > 0 && merged.dailyCap <= 0) {
    merged.dailyCap = incomingSettings.dailyCap;
  }
  if (incomingSettings.monthlyGoal > 0 && merged.monthlyGoal <= 0) {
    merged.monthlyGoal = incomingSettings.monthlyGoal;
  }

  const currentJarTotal = round2(merged.jars.need + merged.jars.future + merged.jars.fun);
  const incomingJarTotal = round2(incomingSettings.jars.need + incomingSettings.jars.future + incomingSettings.jars.fun);
  if (currentJarTotal !== 100 && incomingJarTotal === 100) {
    merged.jars = deepClone(incomingSettings.jars);
  }

  if (!merged.currency && incomingSettings.currency) {
    merged.currency = incomingSettings.currency;
  }
  return merged;
}

function normalizeDayWithSettings(day, settings) {
  return {
    incomes: (day?.incomes || [])
      .map((entry) => {
        const amt = round2(toNumber(entry?.amt));
        if (amt <= 0) return null;
        return {
          id: typeof entry?.id === "string" && entry.id.trim() ? entry.id : id("income"),
          time: typeof entry?.time === "string" ? entry.time : "",
          name: typeof entry?.name === "string" ? entry.name : "",
          amt,
          alloc: normalizeAlloc(entry?.alloc, amt, settings.jars),
        };
      })
      .filter(Boolean),
    expenses: (day?.expenses || [])
      .map((entry) => {
        const amt = round2(toNumber(entry?.amt));
        if (amt <= 0) return null;
        return {
          id: typeof entry?.id === "string" && entry.id.trim() ? entry.id : id("expense"),
          time: typeof entry?.time === "string" ? entry.time : "",
          name: typeof entry?.name === "string" && entry.name.trim() ? entry.name.trim() : "(migrated)",
          amt,
          jar: normalizeJarKey(entry?.jar, "need"),
        };
      })
      .filter(Boolean),
  };
}

function applyDayDefaults(days, settings) {
  const normalizedDays = {};
  for (const [dateKey, day] of Object.entries(days || {})) {
    if (!DATE_KEY_REGEX.test(dateKey)) continue;
    normalizedDays[dateKey] = normalizeDayWithSettings(day, settings);
  }
  return normalizedDays;
}

function hasIncompleteDayData(days) {
  for (const day of Object.values(days || {})) {
    for (const income of day?.incomes || []) {
      if (!isObject(income.alloc)) return true;
      const allocTotal = round2(toNumber(income.alloc.need) + toNumber(income.alloc.future) + toNumber(income.alloc.fun));
      if (Math.abs(allocTotal - round2(toNumber(income.amt))) > 0.02) return true;
    }
    for (const expense of day?.expenses || []) {
      if (!JAR_KEYS.includes(normalizeJarKey(expense.jar, ""))) return true;
    }
  }
  return false;
}

function loadFromNewKeys() {
  const rawSettings = localStorage.getItem(SETTINGS_KEY);
  const rawDays = localStorage.getItem(DAYS_KEY);
  const rawMeta = localStorage.getItem(META_KEY);
  const parsedMeta = safeParse(rawMeta, null);
  const settings = normalizeSettings(safeParse(rawSettings, null));

  return {
    hasNewKeys: rawSettings != null || rawDays != null || rawMeta != null,
    needsMetaUpgrade: !isObject(parsedMeta) || parsedMeta.schemaVersion !== SCHEMA_VERSION,
    settings,
    days: normalizeDays(safeParse(rawDays, null), settings.jars),
    meta: normalizeMeta(parsedMeta),
  };
}

function loadFromLegacyKeys() {
  let found = false;
  let mergedSettingsPartial = {};

  for (const key of LEGACY_SETTINGS_KEYS) {
    const raw = safeParse(localStorage.getItem(key), null);
    if (!isObject(raw)) continue;
    found = true;
    mergedSettingsPartial = {
      ...mergedSettingsPartial,
      ...raw,
      jars: {
        ...(isObject(mergedSettingsPartial.jars) ? mergedSettingsPartial.jars : {}),
        ...(isObject(raw.jars) ? raw.jars : {}),
      },
    };
  }

  const settingsForDays = normalizeSettings(mergedSettingsPartial);
  let mergedDays = {};

  for (const key of LEGACY_DAY_KEYS) {
    const raw = safeParse(localStorage.getItem(key), null);
    if (raw == null) continue;
    found = true;
    mergedDays = mergeDays(mergedDays, normalizeDays(raw, settingsForDays.jars || DEFAULT_SETTINGS.jars));
  }

  const settings = found ? normalizeSettings(mergedSettingsPartial) : null;

  return {
    found,
    settings,
    days: found ? normalizeDays(mergedDays, settings?.jars || DEFAULT_SETTINGS.jars) : null,
  };
}

function removeLegacyKeys() {
  for (const key of [...LEGACY_DAY_KEYS, ...LEGACY_SETTINGS_KEYS]) {
    localStorage.removeItem(key);
  }
}

function touchMeta(meta) {
  return {
    ...(isObject(meta) ? meta : {}),
    schemaVersion: SCHEMA_VERSION,
    updatedAt: nowIso(),
  };
}

function persist(state) {
  state.meta = touchMeta(state.meta);
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
  localStorage.setItem(DAYS_KEY, JSON.stringify(state.days));
  localStorage.setItem(META_KEY, JSON.stringify(state.meta));
}

function ensureState() {
  if (stateCache) return;

  const fromNew = loadFromNewKeys();
  const fromLegacy = loadFromLegacyKeys();

  let merged = {
    settings: fromNew.settings,
    days: fromNew.days,
    meta: fromNew.meta,
  };

  let shouldPersist = !fromNew.hasNewKeys || fromNew.needsMetaUpgrade;

  if (fromLegacy.found) {
    merged.days = mergeDays(merged.days, fromLegacy.days || {});
    if (fromLegacy.settings) {
      merged.settings = mergeSettings(merged.settings, fromLegacy.settings);
    }
    removeLegacyKeys();
    shouldPersist = true;
  }

  const normalizedSettings = normalizeSettings(merged.settings);
  const normalizedDays = applyDayDefaults(normalizeDays(merged.days, normalizedSettings.jars), normalizedSettings);
  stateCache = {
    settings: normalizedSettings,
    days: normalizedDays,
    meta: normalizeMeta(merged.meta),
  };
  if (hasIncompleteDayData(merged.days)) {
    shouldPersist = true;
  }

  if (shouldPersist) {
    persist(stateCache);
  }
}

function getDayMutable(dateKey) {
  const key = normalizeDateKey(dateKey);
  if (!stateCache.days[key]) {
    stateCache.days[key] = { incomes: [], expenses: [] };
  }
  return stateCache.days[key];
}

function removeEmptyDay(dateKey) {
  const day = stateCache.days[dateKey];
  if (!day) return;
  if (day.incomes.length === 0 && day.expenses.length === 0) {
    delete stateCache.days[dateKey];
  }
}

function normalizeImportPayload(payload) {
  if (!isObject(payload)) return null;
  const hasDaysPayload = payload.days != null || (isObject(payload.day) && typeof payload.date === "string");
  if (!hasDaysPayload) return null;

  const rawSettings = payload.settings;
  let rawDays = payload.days;
  const rawMeta = payload.meta;

  if (!rawDays && isObject(payload.day) && typeof payload.date === "string") {
    rawDays = {
      [normalizeDateKey(payload.date)]: payload.day,
    };
  }

  const settings = normalizeSettings(rawSettings);
  return {
    settings,
    days: applyDayDefaults(normalizeDays(rawDays, settings.jars), settings),
    meta: normalizeMeta(rawMeta),
  };
}

export function initStore() {
  ensureState();
  return getState();
}

export function getState() {
  ensureState();
  return deepClone(stateCache);
}

export function getSettings() {
  ensureState();
  return deepClone(stateCache.settings);
}

export function getDays() {
  ensureState();
  return deepClone(stateCache.days);
}

export function getDay(dateKey) {
  ensureState();
  const key = normalizeDateKey(dateKey);
  const day = stateCache.days[key] || { incomes: [], expenses: [] };
  return deepClone(day);
}

export function saveSettings(nextPartial) {
  ensureState();
  const merged = {
    ...stateCache.settings,
    ...(isObject(nextPartial) ? nextPartial : {}),
    jars: {
      ...stateCache.settings.jars,
      ...(isObject(nextPartial?.jars) ? nextPartial.jars : {}),
    },
  };
  stateCache.settings = normalizeSettings(merged);
  persist(stateCache);
  return getSettings();
}

export function addIncome(dateKey, input) {
  ensureState();
  const day = getDayMutable(dateKey);
  const normalized = normalizeIncomeEntry({
    id: id("income"),
    time: input?.time ?? "",
    name: input?.name ?? "",
    amt: input?.amt,
    alloc: input?.alloc,
  }, stateCache.settings.jars);
  if (!normalized) {
    return null;
  }
  day.incomes.push(normalized);
  persist(stateCache);
  return deepClone(normalized);
}

export function deleteIncome(dateKey, incomeId) {
  ensureState();
  const key = normalizeDateKey(dateKey);
  const day = stateCache.days[key];
  if (!day) return false;

  const before = day.incomes.length;
  day.incomes = day.incomes.filter((item) => item.id !== incomeId);
  const changed = day.incomes.length !== before;
  if (changed) {
    removeEmptyDay(key);
    persist(stateCache);
  }
  return changed;
}

export function addExpense(dateKey, input) {
  ensureState();
  const day = getDayMutable(dateKey);
  const normalized = normalizeExpenseEntry({
    id: id("expense"),
    time: input?.time ?? "",
    name: input?.name ?? "",
    amt: input?.amt,
    jar: input?.jar,
  });
  if (!normalized) {
    return null;
  }
  day.expenses.push(normalized);
  persist(stateCache);
  return deepClone(normalized);
}

export function deleteExpense(dateKey, expenseId) {
  ensureState();
  const key = normalizeDateKey(dateKey);
  const day = stateCache.days[key];
  if (!day) return false;

  const before = day.expenses.length;
  day.expenses = day.expenses.filter((item) => item.id !== expenseId);
  const changed = day.expenses.length !== before;
  if (changed) {
    removeEmptyDay(key);
    persist(stateCache);
  }
  return changed;
}

export function buildDayExport(dateKey) {
  ensureState();
  const key = normalizeDateKey(dateKey);
  const day = stateCache.days[key] || { incomes: [], expenses: [] };
  return {
    settings: deepClone(stateCache.settings),
    days: {
      [key]: deepClone(day),
    },
    meta: normalizeMeta(stateCache.meta),
  };
}

export function buildAllExport() {
  ensureState();
  return {
    settings: deepClone(stateCache.settings),
    days: deepClone(stateCache.days),
    meta: normalizeMeta(stateCache.meta),
  };
}

export function importAll(payload) {
  ensureState();
  const normalized = normalizeImportPayload(payload);
  if (!normalized) {
    throw new Error("Invalid import payload");
  }
  stateCache = normalized;
  persist(stateCache);
  return getState();
}

export const STORAGE_KEYS = Object.freeze({
  SETTINGS_KEY,
  DAYS_KEY,
  META_KEY,
});
