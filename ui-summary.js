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
    tableBody: document.getElementById("summary-table-body"),
    exportDayBtn: document.getElementById("export-day-btn"),
    exportAllBtn: document.getElementById("export-all-btn"),
    importFile: document.getElementById("import-all-file"),
    importBtn: document.getElementById("import-all-btn"),
  };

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

  function render({ mode, isCustomMode, startDate, endDate, rangeLabel, totals, rows, currency }) {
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
  }

  return { render };
}
