import * as storage from "./storage.js";
import { getMonthRange, getRangeTotals, getWeekRange, getYearRange, todayKey, toDateKey } from "./calc.js";
import { createLogUI } from "./ui-log.js";
import { createPlanUI } from "./ui-plan.js";
import { createSummaryUI } from "./ui-summary.js";

const state = {
  selectedDate: todayKey(),
  summaryMode: "today",
  summaryCustomStartDate: todayKey(),
  summaryCustomEndDate: todayKey(),
};

let logUI;
let planUI;
let summaryUI;

function dateSuffix() {
  return todayKey().replaceAll("-", "");
}

function downloadJson(filename, payload) {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function resolveSummaryRange() {
  const today = todayKey();
  if (state.summaryMode === "today") {
    return { start: today, end: today, isCustomMode: false };
  }
  if (state.summaryMode === "thisWeek") {
    const range = getWeekRange(today);
    return { ...range, isCustomMode: false };
  }
  if (state.summaryMode === "thisMonth") {
    const range = getMonthRange(today);
    return { ...range, isCustomMode: false };
  }
  if (state.summaryMode === "thisYear") {
    const range = getYearRange(today);
    return { ...range, isCustomMode: false };
  }
  const start = toDateKey(state.summaryCustomStartDate);
  const end = toDateKey(state.summaryCustomEndDate);
  return { start, end, isCustomMode: true };
}

function renderAll() {
  const settings = storage.getSettings();
  const days = storage.getDays();
  const day = days[state.selectedDate] || { incomes: [], expenses: [] };

  const dayTotals = logUI.render({
    dateKey: state.selectedDate,
    day,
    settings,
  });

  planUI.render({
    settings,
    incomeTotalToday: dayTotals.incomeTotalToday,
  });

  const summaryRange = resolveSummaryRange();
  const rangeResult = getRangeTotals(days, summaryRange.start, summaryRange.end);

  summaryUI.render({
    mode: state.summaryMode,
    isCustomMode: summaryRange.isCustomMode,
    startDate: summaryRange.start,
    endDate: summaryRange.end,
    rangeLabel: `${summaryRange.start} ถึง ${summaryRange.end}`,
    totals: rangeResult,
    rows: rangeResult.rows,
    currency: settings.currency,
  });
}

function setupSectionNav() {
  const buttons = [...document.querySelectorAll("[data-scroll-to]")];
  const sections = buttons
    .map((button) => document.getElementById(button.dataset.scrollTo))
    .filter(Boolean);

  function setActive(activeId) {
    for (const button of buttons) {
      button.classList.toggle("active", button.dataset.scrollTo === activeId);
    }
  }

  for (const button of buttons) {
    button.addEventListener("click", () => {
      const target = document.getElementById(button.dataset.scrollTo);
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
      setActive(button.dataset.scrollTo);
    });
  }

  if ("IntersectionObserver" in window && sections.length) {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target?.id) {
          setActive(visible.target.id);
        }
      },
      { threshold: 0.3 }
    );
    for (const section of sections) observer.observe(section);
  }
}

function setupUI() {
  logUI = createLogUI({
    onDateChange: (nextDate) => {
      state.selectedDate = toDateKey(nextDate);
      renderAll();
    },
    onAddIncome: (entry) => {
      storage.addIncome(state.selectedDate, entry);
      renderAll();
    },
    onDeleteIncome: (id) => {
      storage.deleteIncome(state.selectedDate, id);
      renderAll();
    },
    onAddExpense: (entry) => {
      storage.addExpense(state.selectedDate, entry);
      renderAll();
    },
    onDeleteExpense: (id) => {
      storage.deleteExpense(state.selectedDate, id);
      renderAll();
    },
  });

  planUI = createPlanUI({
    onSavePlan: (nextPlan) => {
      storage.saveSettings(nextPlan);
      renderAll();
    },
  });

  summaryUI = createSummaryUI({
    onChangeMode: (mode) => {
      state.summaryMode = mode;
      renderAll();
    },
    onChangeRange: ({ startDate, endDate }) => {
      const nextStart = toDateKey(startDate);
      const nextEnd = toDateKey(endDate);
      if (nextStart > nextEnd) {
        alert("วันที่เริ่มต้นต้องไม่มากกว่าวันที่สิ้นสุด");
        return;
      }
      state.summaryCustomStartDate = nextStart;
      state.summaryCustomEndDate = nextEnd;
      renderAll();
    },
    onExportDay: () => {
      const payload = storage.buildDayExport(state.selectedDate);
      downloadJson(`kong-ngoen-day-${state.selectedDate}.json`, payload);
    },
    onExportAll: () => {
      const payload = storage.buildAllExport();
      downloadJson(`kong-ngoen-all-${dateSuffix()}.json`, payload);
    },
    onImportAll: (payload) => {
      try {
        storage.importAll(payload);
        renderAll();
      } catch (_error) {
        alert("ไม่สามารถ import ไฟล์นี้ได้");
      }
    },
  });
}

function init() {
  storage.initStore();
  setupSectionNav();
  setupUI();
  renderAll();
}

window.addEventListener("DOMContentLoaded", init);
