import { formatMoney, toDateKey } from "./calc.js";

export function createSummaryUI(handlers) {
  const els = {
    mode: document.getElementById("summary-mode"),
    startDate: document.getElementById("summary-start-date"),
    endDate: document.getElementById("summary-end-date"),
    rangeLabel: document.getElementById("summary-range-label"),
    totalIncome: document.getElementById("summary-total-income"),
    totalSpent: document.getElementById("summary-total-spent"),
    netBalance: document.getElementById("summary-net-balance"),
    jarNeed: document.getElementById("summary-jar-need"),
    jarFuture: document.getElementById("summary-jar-future"),
    jarFun: document.getElementById("summary-jar-fun"),
    tableBody: document.getElementById("summary-table-body"),
    monthlyMonthInput: document.getElementById("monthly-progress-month"),
    monthlyStatus: document.getElementById("monthly-status"),
    monthlyDaysLeft: document.getElementById("monthly-days-left"),
    monthlyProgressFill: document.getElementById("monthly-progress-bar-fill"),
    monthlyProgressPercent: document.getElementById("monthly-progress-percent"),
    monthlyGoalValue: document.getElementById("monthly-goal-value"),
    monthlySavedValue: document.getElementById("monthly-saved-value"),
    monthlyRemainingValue: document.getElementById("monthly-remaining-value"),
    monthlyRequiredValue: document.getElementById("monthly-required-value"),
    monthlyExpectedValue: document.getElementById("monthly-expected-value"),
    exportDayBtn: document.getElementById("export-day-btn"),
    exportAllBtn: document.getElementById("export-all-btn"),
    importFile: document.getElementById("import-all-file"),
    importBtn: document.getElementById("import-all-btn"),
    chartModal: document.getElementById("chart-modal"),
    chartCanvas: document.getElementById("chart-canvas"),
    chartTitle: document.getElementById("chart-title"),
    chartSubtitle: document.getElementById("chart-subtitle"),
    chartCloseBtn: document.getElementById("chart-close-btn"),
  };
  const chartTriggers = [...document.querySelectorAll("[data-chart-trigger]")];

  function emitRangeChange() {
    handlers.onChangeRange({
      startDate: toDateKey(els.startDate?.value),
      endDate: toDateKey(els.endDate?.value),
    });
  }

  els.mode?.addEventListener("change", () => {
    handlers.onChangeMode(els.mode.value);
  });
  els.startDate?.addEventListener("change", emitRangeChange);
  els.endDate?.addEventListener("change", emitRangeChange);
  els.monthlyMonthInput?.addEventListener("change", () => {
    handlers.onChangeMonthlyProgressMonth(els.monthlyMonthInput.value);
  });
  for (const trigger of chartTriggers) {
    trigger.setAttribute("role", "button");
    trigger.setAttribute("tabindex", "0");
    trigger.addEventListener("click", () => {
      handlers.onOpenChart(trigger.dataset.chartTrigger);
    });
    trigger.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        handlers.onOpenChart(trigger.dataset.chartTrigger);
      }
    });
  }
  els.chartCloseBtn?.addEventListener("click", () => handlers.onCloseChart());

  els.exportDayBtn?.addEventListener("click", () => handlers.onExportDay());
  els.exportAllBtn?.addEventListener("click", () => handlers.onExportAll());

  els.importBtn?.addEventListener("click", async () => {
    const file = els.importFile?.files?.[0];
    if (!file) {
      alert("กรุณาเลือกไฟล์ JSON ก่อน import");
      return;
    }

    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      handlers.onImportAll(payload);
      if (els.importFile) {
        els.importFile.value = "";
      }
    } catch (_error) {
      alert("ไฟล์ JSON ไม่ถูกต้อง");
    }
  });

  function renderRows(rows, currency) {
    if (!els.tableBody) return;
    if (!rows.length) {
      els.tableBody.innerHTML = '<tr><td colspan="4" class="empty-row">ไม่มีข้อมูลในช่วงนี้</td></tr>';
      return;
    }

    els.tableBody.innerHTML = rows
      .map(
        (row) => `
      <tr>
        <td>${row.date}</td>
        <td class="cell-amt">${formatMoney(row.income, currency)}</td>
        <td class="cell-amt">${formatMoney(row.spent, currency)}</td>
        <td class="cell-amt">${formatMoney(row.balance, currency)}</td>
      </tr>`
      )
      .join("");
  }

  function renderJarSnapshot(jarTotals, currency) {
    if (els.jarNeed) els.jarNeed.textContent = formatMoney(jarTotals?.balance?.need || 0, currency);
    if (els.jarFuture) els.jarFuture.textContent = formatMoney(jarTotals?.balance?.future || 0, currency);
    if (els.jarFun) els.jarFun.textContent = formatMoney(jarTotals?.balance?.fun || 0, currency);
  }

  function renderMonthlyProgress(monthlyProgress, currency) {
    if (!monthlyProgress) return;
    if (els.monthlyMonthInput && els.monthlyMonthInput.value !== monthlyProgress.monthKey) {
      els.monthlyMonthInput.value = monthlyProgress.monthKey;
    }

    if (els.monthlyGoalValue) {
      els.monthlyGoalValue.textContent =
        monthlyProgress.monthlyGoal > 0 ? formatMoney(monthlyProgress.monthlyGoal, currency) : "—";
    }
    if (els.monthlySavedValue) {
      els.monthlySavedValue.textContent = formatMoney(monthlyProgress.savedSoFar, currency);
    }
    if (els.monthlyRemainingValue) {
      els.monthlyRemainingValue.textContent =
        monthlyProgress.remaining == null ? "—" : formatMoney(monthlyProgress.remaining, currency);
    }
    if (els.monthlyRequiredValue) {
      els.monthlyRequiredValue.textContent =
        monthlyProgress.requiredPerDay == null ? "—" : formatMoney(monthlyProgress.requiredPerDay, currency);
    }
    if (els.monthlyExpectedValue) {
      els.monthlyExpectedValue.textContent =
        monthlyProgress.expectedByToday == null ? "—" : formatMoney(monthlyProgress.expectedByToday, currency);
    }
    if (els.monthlyDaysLeft) {
      els.monthlyDaysLeft.textContent = String(monthlyProgress.daysLeft ?? 0);
    }

    if (els.monthlyProgressPercent) {
      els.monthlyProgressPercent.textContent =
        monthlyProgress.progressPct == null ? "—" : `${monthlyProgress.progressPct.toFixed(2)}%`;
    }

    if (els.monthlyProgressFill) {
      els.monthlyProgressFill.style.width = `${monthlyProgress.progressPct ?? 0}%`;
      els.monthlyProgressFill.classList.remove("status-done", "status-on-track", "status-behind", "status-no-goal");
      els.monthlyProgressFill.classList.add(`status-${monthlyProgress.status}`);
    }

    if (els.monthlyStatus) {
      let statusText = "ยังไม่ตั้งเป้าหมาย";
      if (monthlyProgress.status === "done") statusText = "ถึงเป้าหมายแล้ว";
      if (monthlyProgress.status === "on-track") statusText = "อยู่ในแผน";
      if (monthlyProgress.status === "behind") statusText = "ช้ากว่าแผน";
      els.monthlyStatus.textContent = statusText;
      els.monthlyStatus.classList.remove("status-done", "status-on-track", "status-behind", "status-no-goal");
      els.monthlyStatus.classList.add(`status-${monthlyProgress.status}`);
    }
  }

  function drawLineChart(ctx, width, height, labels, seriesList) {
    const pad = { top: 20, right: 24, bottom: 28, left: 48 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const allValues = seriesList.flatMap((s) => s.data);
    const minValue = Math.min(0, ...allValues);
    const maxValue = Math.max(1, ...allValues);
    const range = maxValue - minValue || 1;

    ctx.strokeStyle = "#d0d5dd";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.left, pad.top);
    ctx.lineTo(pad.left, pad.top + plotH);
    ctx.lineTo(pad.left + plotW, pad.top + plotH);
    ctx.stroke();

    seriesList.forEach((series) => {
      ctx.strokeStyle = series.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      series.data.forEach((value, idx) => {
        const x = pad.left + (plotW * idx) / Math.max(1, labels.length - 1);
        const y = pad.top + ((maxValue - value) / range) * plotH;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    });
  }

  function drawBarChart(ctx, width, height, labels, seriesList, stacked) {
    const pad = { top: 20, right: 24, bottom: 28, left: 48 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;
    const allValues = seriesList.flatMap((s) => s.data);
    const stackedTotals = stacked ? labels.map((_l, i) => seriesList.reduce((s, t) => s + (t.data[i] || 0), 0)) : [];
    const maxValue = Math.max(1, ...allValues, ...stackedTotals);

    ctx.strokeStyle = "#d0d5dd";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.left, pad.top);
    ctx.lineTo(pad.left, pad.top + plotH);
    ctx.lineTo(pad.left + plotW, pad.top + plotH);
    ctx.stroke();

    const slotW = plotW / Math.max(1, labels.length);
    const barW = stacked ? slotW * 0.55 : (slotW * 0.7) / Math.max(1, seriesList.length);

    labels.forEach((_label, idx) => {
      if (stacked) {
        let offsetY = 0;
        seriesList.forEach((series) => {
          const value = Math.max(0, series.data[idx] || 0);
          const h = (value / maxValue) * plotH;
          const x = pad.left + idx * slotW + (slotW - barW) / 2;
          const y = pad.top + plotH - h - offsetY;
          ctx.fillStyle = series.color;
          ctx.fillRect(x, y, barW, h);
          offsetY += h;
        });
      } else {
        seriesList.forEach((series, sIdx) => {
          const value = Math.max(0, series.data[idx] || 0);
          const h = (value / maxValue) * plotH;
          const x = pad.left + idx * slotW + (slotW - barW * seriesList.length) / 2 + sIdx * barW;
          const y = pad.top + plotH - h;
          ctx.fillStyle = series.color;
          ctx.fillRect(x, y, barW - 1, h);
        });
      }
    });
  }

  function renderChart(chartSpec) {
    if (!els.chartModal || !els.chartCanvas || !els.chartTitle || !els.chartSubtitle) return;
    if (!chartSpec) {
      els.chartModal.hidden = true;
      return;
    }

    els.chartModal.hidden = false;
    els.chartTitle.textContent = chartSpec.title;
    els.chartSubtitle.textContent = chartSpec.subtitle || "";

    const ctx = els.chartCanvas.getContext("2d");
    if (!ctx) return;
    const width = els.chartCanvas.clientWidth || 820;
    const height = Number(els.chartCanvas.getAttribute("height")) || 260;
    els.chartCanvas.width = width;
    els.chartCanvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#101828";
    ctx.font = "12px Segoe UI";

    if (chartSpec.kind === "bar") {
      drawBarChart(ctx, width, height, chartSpec.labels, chartSpec.series, !!chartSpec.stacked);
    } else {
      drawLineChart(ctx, width, height, chartSpec.labels, chartSpec.series);
    }
  }

  function render({
    mode,
    isCustomMode,
    startDate,
    endDate,
    rangeLabel,
    totals,
    rows,
    jarTotals,
    currency,
    monthlyProgress,
    chartSpec,
  }) {
    if (els.mode && els.mode.value !== mode) els.mode.value = mode;
    if (els.startDate && els.startDate.value !== startDate) els.startDate.value = startDate;
    if (els.endDate && els.endDate.value !== endDate) els.endDate.value = endDate;
    if (els.startDate) els.startDate.disabled = !isCustomMode;
    if (els.endDate) els.endDate.disabled = !isCustomMode;
    if (els.rangeLabel) els.rangeLabel.textContent = rangeLabel;

    if (els.totalIncome) els.totalIncome.textContent = formatMoney(totals.totalIncome, currency);
    if (els.totalSpent) els.totalSpent.textContent = formatMoney(totals.totalSpent, currency);
    if (els.netBalance) els.netBalance.textContent = formatMoney(totals.netBalance, currency);

    renderRows(rows, currency);
    renderJarSnapshot(jarTotals, currency);
    renderMonthlyProgress(monthlyProgress, currency);
    renderChart(chartSpec);
  }

  return { render };
}
