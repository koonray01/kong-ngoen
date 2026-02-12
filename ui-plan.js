import { formatMoney } from "./calc.js";

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function createPlanUI(handlers) {
  const els = {
    form: document.getElementById("plan-form"),
    dailyCap: document.getElementById("daily-cap"),
    monthlyGoal: document.getElementById("monthly-goal"),
    jarNeed: document.getElementById("jar-need"),
    jarFuture: document.getElementById("jar-future"),
    jarFun: document.getElementById("jar-fun"),
    jarsTotal: document.getElementById("jars-total-msg"),
    baseIncome: document.getElementById("jar-base-income"),
    resultNeed: document.getElementById("jar-result-need"),
    resultFuture: document.getElementById("jar-result-future"),
    resultFun: document.getElementById("jar-result-fun"),
  };

  els.form?.addEventListener("submit", (event) => {
    event.preventDefault();

    const dailyCap = Number(els.dailyCap.value);
    const monthlyGoal = Number(els.monthlyGoal.value);
    const need = Number(els.jarNeed.value);
    const future = Number(els.jarFuture.value);
    const fun = Number(els.jarFun.value);

    if (!Number.isFinite(dailyCap) || dailyCap < 0) {
      alert("dailyCap ต้องเป็นเลข 0 หรือมากกว่า");
      return;
    }
    if (!Number.isFinite(monthlyGoal) || monthlyGoal < 0) {
      alert("monthlyGoal ต้องเป็นเลข 0 หรือมากกว่า");
      return;
    }
    if (![need, future, fun].every((value) => Number.isFinite(value) && value >= 0)) {
      alert("เปอร์เซ็นต์กองเงินต้องเป็นเลข 0 หรือมากกว่า");
      return;
    }

    const totalPercent = round2(need + future + fun);
    if (totalPercent !== 100) {
      alert("เปอร์เซ็นต์ need/future/fun ต้องรวมกันเป็น 100%");
      return;
    }

    handlers.onSavePlan({
      dailyCap: round2(dailyCap),
      monthlyGoal: round2(monthlyGoal),
      jars: {
        need: round2(need),
        future: round2(future),
        fun: round2(fun),
      },
    });
  });

  function updateJarsHint(need, future, fun) {
    if (!els.jarsTotal) return;
    const total = round2(need + future + fun);
    els.jarsTotal.textContent = `รวม ${total.toFixed(2)}%`;
    els.jarsTotal.classList.toggle("ok", total === 100);
    els.jarsTotal.classList.toggle("warn", total !== 100);
  }

  function renderJarResults(settings, incomeTotalToday) {
    const income = Number(incomeTotalToday) || 0;
    const needAmt = round2((income * settings.jars.need) / 100);
    const futureAmt = round2((income * settings.jars.future) / 100);
    const funAmt = round2((income * settings.jars.fun) / 100);
    const currency = settings.currency || "THB";

    if (els.baseIncome) els.baseIncome.textContent = formatMoney(income, currency);
    if (els.resultNeed) els.resultNeed.textContent = formatMoney(needAmt, currency);
    if (els.resultFuture) els.resultFuture.textContent = formatMoney(futureAmt, currency);
    if (els.resultFun) els.resultFun.textContent = formatMoney(funAmt, currency);
  }

  function render({ settings, incomeTotalToday }) {
    if (els.dailyCap) els.dailyCap.value = settings.dailyCap;
    if (els.monthlyGoal) els.monthlyGoal.value = settings.monthlyGoal;
    if (els.jarNeed) els.jarNeed.value = settings.jars.need;
    if (els.jarFuture) els.jarFuture.value = settings.jars.future;
    if (els.jarFun) els.jarFun.value = settings.jars.fun;
    updateJarsHint(settings.jars.need, settings.jars.future, settings.jars.fun);
    renderJarResults(settings, incomeTotalToday);
  }

  return { render };
}
