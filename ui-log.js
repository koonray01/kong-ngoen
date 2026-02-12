import { computeDayTotals, formatMoney, todayKey, toDateKey } from "./calc.js";

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function nowHHMM() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function createLogUI(handlers) {
  const els = {
    dateInput: document.getElementById("log-date"),
    todayBtn: document.getElementById("log-date-today"),
    incomeForm: document.getElementById("income-form"),
    incomeName: document.getElementById("income-name"),
    incomeAmt: document.getElementById("income-amt"),
    incomeBody: document.getElementById("income-table-body"),
    expenseForm: document.getElementById("expense-form"),
    expenseName: document.getElementById("expense-name"),
    expenseAmt: document.getElementById("expense-amt"),
    expenseJar: document.getElementById("expense-jar"),
    expenseBody: document.getElementById("expense-table-body"),
    leftCard: document.getElementById("left-to-spend-card"),
    leftValue: document.getElementById("left-to-spend-value"),
    incomeTotal: document.getElementById("today-income-total"),
    spentTotal: document.getElementById("today-spent-total"),
    balanceTotal: document.getElementById("today-balance-total"),
    jarNeedBalance: document.getElementById("jar-balance-need"),
    jarFutureBalance: document.getElementById("jar-balance-future"),
    jarFunBalance: document.getElementById("jar-balance-fun"),
  };

  els.dateInput?.addEventListener("change", () => {
    handlers.onDateChange(toDateKey(els.dateInput.value));
  });

  els.todayBtn?.addEventListener("click", () => {
    handlers.onDateChange(todayKey());
  });

  els.incomeForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const amt = Number(els.incomeAmt.value);
    if (!Number.isFinite(amt) || amt <= 0) {
      alert("กรุณากรอกจำนวนเงินรายรับที่มากกว่า 0");
      return;
    }

    handlers.onAddIncome({
      name: els.incomeName.value.trim(),
      amt,
      time: nowHHMM(),
    });

    els.incomeForm.reset();
    els.incomeName.focus();
  });

  els.expenseForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = els.expenseName.value.trim();
    const amt = Number(els.expenseAmt.value);

    if (!name) {
      alert("กรุณากรอกชื่อรายการรายจ่าย");
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      alert("กรุณากรอกจำนวนเงินรายจ่ายที่มากกว่า 0");
      return;
    }

    handlers.onAddExpense({
      name,
      amt,
      time: nowHHMM(),
      jar: els.expenseJar?.value || "need",
    });

    els.expenseForm.reset();
    els.expenseName.focus();
  });

  els.incomeBody?.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.matches("[data-delete-income]")) {
      handlers.onDeleteIncome(target.dataset.deleteIncome);
    }
  });

  els.expenseBody?.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.matches("[data-delete-expense]")) {
      handlers.onDeleteExpense(target.dataset.deleteExpense);
    }
  });

  function renderIncomes(day, currency) {
    const incomes = day?.incomes || [];
    if (!els.incomeBody) return;

    if (incomes.length === 0) {
      els.incomeBody.innerHTML = '<tr><td colspan="7" class="empty-row">ยังไม่มีรายรับ</td></tr>';
      return;
    }

    els.incomeBody.innerHTML = incomes
      .map(
        (item) => `
        <tr>
          <td>${escapeHtml(item.time || "-")}</td>
          <td>${escapeHtml(item.name || "-")}</td>
          <td class="cell-amt">${formatMoney(item.amt, currency)}</td>
          <td class="cell-amt">${formatMoney(item.alloc?.need || 0, currency)}</td>
          <td class="cell-amt">${formatMoney(item.alloc?.future || 0, currency)}</td>
          <td class="cell-amt">${formatMoney(item.alloc?.fun || 0, currency)}</td>
          <td><button class="btn btn-danger btn-sm" data-delete-income="${escapeHtml(item.id)}">ลบ</button></td>
        </tr>`
      )
      .join("");
  }

  function renderExpenses(day, currency) {
    const expenses = day?.expenses || [];
    if (!els.expenseBody) return;

    if (expenses.length === 0) {
      els.expenseBody.innerHTML = '<tr><td colspan="5" class="empty-row">ยังไม่มีรายจ่าย</td></tr>';
      return;
    }

    els.expenseBody.innerHTML = expenses
      .map(
        (item) => `
        <tr>
          <td>${escapeHtml(item.time || "-")}</td>
          <td>${escapeHtml(item.name || "-")}</td>
          <td>${escapeHtml(item.jar || "need")}</td>
          <td class="cell-amt">${formatMoney(item.amt, currency)}</td>
          <td><button class="btn btn-danger btn-sm" data-delete-expense="${escapeHtml(item.id)}">ลบ</button></td>
        </tr>`
      )
      .join("");
  }

  function renderJarBalances(jarBalances, currency) {
    if (els.jarNeedBalance) els.jarNeedBalance.textContent = formatMoney(jarBalances?.need || 0, currency);
    if (els.jarFutureBalance) els.jarFutureBalance.textContent = formatMoney(jarBalances?.future || 0, currency);
    if (els.jarFunBalance) els.jarFunBalance.textContent = formatMoney(jarBalances?.fun || 0, currency);
  }

  function renderSummary(day, settings) {
    const totals = computeDayTotals(day, settings.dailyCap);
    const currency = settings.currency || "THB";

    if (els.incomeTotal) els.incomeTotal.textContent = formatMoney(totals.incomeTotalToday, currency);
    if (els.spentTotal) els.spentTotal.textContent = formatMoney(totals.spentToday, currency);
    if (els.balanceTotal) els.balanceTotal.textContent = formatMoney(totals.balanceToday, currency);

    if (els.leftValue) {
      els.leftValue.textContent = totals.leftToSpendToday == null ? "—" : formatMoney(totals.leftToSpendToday, currency);
    }
    if (els.leftCard) {
      els.leftCard.classList.remove("status-positive", "status-negative", "status-neutral");
      if (totals.leftToSpendToday == null) {
        els.leftCard.classList.add("status-neutral");
      } else if (totals.leftToSpendToday >= 0) {
        els.leftCard.classList.add("status-positive");
      } else {
        els.leftCard.classList.add("status-negative");
      }
    }

    return totals;
  }

  function render({ dateKey, day, settings, jarBalances }) {
    if (els.dateInput && els.dateInput.value !== dateKey) {
      els.dateInput.value = dateKey;
    }
    renderIncomes(day, settings.currency);
    renderExpenses(day, settings.currency);
    renderJarBalances(jarBalances, settings.currency);
    return renderSummary(day, settings);
  }

  return { render };
}
