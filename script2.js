// JavaScript source code
const TX_STORAGE_KEY = "methuja_spendwise_tx_v1";
const BUDGET_STORAGE_KEY = "methuja_spendwise_budget_v1";

const txForm = document.getElementById("txForm");
const typeInput = document.getElementById("typeInput");
const amountInput = document.getElementById("amountInput");
const categoryInput = document.getElementById("categoryInput");
const dateInput = document.getElementById("dateInput");
const noteInput = document.getElementById("noteInput");
const submitBtn = document.getElementById("submitBtn");
const cancelEditBtn = document.getElementById("cancelEditBtn");

const budgetInput = document.getElementById("budgetInput");
const saveBudgetBtn = document.getElementById("saveBudgetBtn");
const budgetMeterSection = document.getElementById("budgetMeterSection");
const budgetMeterText = document.getElementById("budgetMeterText");
const budgetMeterAmount = document.getElementById("budgetMeterAmount");
const budgetMeterFill = document.getElementById("budgetMeterFill");

const netBalanceEl = document.getElementById("netBalance");
const totalIncomeEl = document.getElementById("totalIncome");
const totalExpenseEl = document.getElementById("totalExpense");
const budgetLeftEl = document.getElementById("budgetLeft");

const searchInput = document.getElementById("searchInput");
const pillBtns = document.querySelectorAll(".pill-btn");
const txList = document.getElementById("txList");
const emptyState = document.getElementById("emptyState");
const entryCountEl = document.getElementById("entryCount");

const categoryBreakdownEl = document.getElementById("categoryBreakdown");
const chartCanvas = document.getElementById("categoryChart");
const ctx = chartCanvas.getContext("2d");

const exportBtn = document.getElementById("exportBtn");
const importInput = document.getElementById("importInput");
const clearAllBtn = document.getElementById("clearAllBtn");

const CATEGORY_COLORS = {
    "Food": "#34d399",
    "Transport": "#38bdf8",
    "Data & Bills": "#a78bfa",
    "Study & Gear": "#fbbf24",
    "Shopping": "#f472b6",
    "Salary / Allowance": "#2dd4bf",
    "Other": "#94a3b8"
};

let transactions = JSON.parse(localStorage.getItem(TX_STORAGE_KEY)) || [];
let monthlyBudget = Number(localStorage.getItem(BUDGET_STORAGE_KEY)) || 0;
let activeTypeFilter = "all";
let searchTerm = "";
let editingId = null;

function todayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

dateInput.value = todayISO();
if (monthlyBudget > 0) {
    budgetInput.value = monthlyBudget;
}

function formatNum(num) {
    return Number(num || 0).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function saveData() {
    localStorage.setItem(TX_STORAGE_KEY, JSON.stringify(transactions));
    localStorage.setItem(BUDGET_STORAGE_KEY, String(monthlyBudget));
}

function resetForm() {
    editingId = null;
    submitBtn.textContent = "+ Add Entry";
    cancelEditBtn.classList.add("hidden");
    amountInput.value = "";
    noteInput.value = "";
    dateInput.value = todayISO();
}

function startEdit(tx) {
    editingId = tx.id;
    typeInput.value = tx.type;
    amountInput.value = tx.amount;
    categoryInput.value = tx.category;
    dateInput.value = tx.date;
    noteInput.value = tx.note;
    submitBtn.textContent = "Update Entry";
    cancelEditBtn.classList.remove("hidden");
    amountInput.focus();
}

function renderSummary(expenseTotalsByCat) {
    const income = transactions
        .filter((t) => t.type === "income")
        .reduce((sum, t) => sum + t.amount, 0);

    const expense = transactions
        .filter((t) => t.type === "expense")
        .reduce((sum, t) => sum + t.amount, 0);

    const net = income - expense;

    totalIncomeEl.textContent = `+${formatNum(income)}`;
    totalExpenseEl.textContent = `-${formatNum(expense)}`;
    netBalanceEl.textContent = `${net >= 0 ? "" : "-"}${formatNum(Math.abs(net))}`;

    if (monthlyBudget > 0) {
        const left = monthlyBudget - expense;
        const usedPct = Math.min(100, Math.round((expense / monthlyBudget) * 100));
        const rawPct = Math.round((expense / monthlyBudget) * 100);

        budgetLeftEl.textContent = `${left >= 0 ? "" : "-"}${formatNum(Math.abs(left))}`;
        budgetMeterSection.classList.remove("hidden");
        budgetMeterText.textContent = `${rawPct}% of monthly budget used`;
        budgetMeterAmount.textContent = `${formatNum(expense)} / ${formatNum(monthlyBudget)}`;
        budgetMeterFill.style.width = `${usedPct}%`;
        budgetMeterFill.classList.toggle("warn", rawPct >= 80);
    } else {
        budgetLeftEl.textContent = "Not set";
        budgetMeterSection.classList.add("hidden");
    }

    renderChart(expenseTotalsByCat, expense);
}

function renderChart(catTotals, totalExpense) {
    const entries = Object.entries(catTotals).filter(([, val]) => val > 0);
    ctx.clearRect(0, 0, chartCanvas.width, chartCanvas.height);
    categoryBreakdownEl.innerHTML = "";

    const cx = chartCanvas.width / 2;
    const cy = chartCanvas.height / 2;
    const radius = 86;

    if (entries.length === 0 || totalExpense <= 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
        ctx.lineWidth = 22;
        ctx.stroke();

        ctx.fillStyle = "#94a3b8";
        ctx.font = "13px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("No expenses yet", cx, cy + 4);

        const emptyLi = document.createElement("li");
        emptyLi.className = "breakdown-item";
        emptyLi.textContent = "Add an expense to see category breakdown.";
        categoryBreakdownEl.appendChild(emptyLi);
        return;
    }

    let startAngle = -Math.PI / 2;
    entries.forEach(([cat, val]) => {
        const sliceAngle = (val / totalExpense) * Math.PI * 2;
        const color = CATEGORY_COLORS[cat] || "#38bdf8";

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, startAngle, startAngle + sliceAngle);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();

        startAngle += sliceAngle;

        const pct = Math.round((val / totalExpense) * 100);
        const li = document.createElement("li");
        li.className = "breakdown-item";

        const left = document.createElement("span");
        left.className = "cat-dot-wrap";
        const dot = document.createElement("span");
        dot.className = "cat-dot";
        dot.style.background = color;
        const name = document.createElement("span");
        name.textContent = `${cat} (${pct}%)`;
        left.appendChild(dot);
        left.appendChild(name);

        const amt = document.createElement("strong");
        amt.textContent = formatNum(val);

        li.appendChild(left);
        li.appendChild(amt);
        categoryBreakdownEl.appendChild(li);
    });

    // Donut inner cutout
    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0, Math.PI * 2);
    ctx.fillStyle = "#111b2e";
    ctx.fill();
}

function renderList() {
    const expenseTotalsByCat = {};
    transactions.forEach((t) => {
        if (t.type === "expense") {
            expenseTotalsByCat[t.category] = (expenseTotalsByCat[t.category] || 0) + t.amount;
        }
    });

    renderSummary(expenseTotalsByCat);

    const q = searchTerm.toLowerCase();
    const filtered = transactions.filter((t) => {
        const matchesType = activeTypeFilter === "all" || t.type === activeTypeFilter;
        const matchesSearch =
            !q ||
            (t.note || "").toLowerCase().includes(q) ||
            (t.category || "").toLowerCase().includes(q);
        return matchesType && matchesSearch;
    });

    txList.innerHTML = "";
    emptyState.classList.toggle("hidden", filtered.length > 0);
    entryCountEl.textContent =
        filtered.length === transactions.length
            ? `${transactions.length} entries`
            : `${filtered.length} of ${transactions.length} entries`;

    filtered.forEach((tx) => {
        const li = document.createElement("li");
        li.className = `tx-item ${tx.type}`;

        const info = document.createElement("div");
        info.className = "tx-info";

        const title = document.createElement("span");
        title.className = "tx-title";
        title.textContent = tx.note || tx.category;

        const meta = document.createElement("span");
        meta.className = "tx-meta";
        meta.textContent = `${tx.category} • ${tx.date}`;

        info.appendChild(title);
        info.appendChild(meta);

        const right = document.createElement("div");
        right.className = "tx-right";

        const amount = document.createElement("span");
        amount.className = "tx-amount";
        amount.textContent = `${tx.type === "income" ? "+" : "-"}${formatNum(tx.amount)}`;

        const editBtn = document.createElement("button");
        editBtn.className = "icon-btn";
        editBtn.type = "button";
        editBtn.textContent = "✎";
        editBtn.title = "Edit entry";
        editBtn.addEventListener("click", () => startEdit(tx));

        const delBtn = document.createElement("button");
        delBtn.className = "icon-btn";
        delBtn.type = "button";
        delBtn.textContent = "✕";
        delBtn.title = "Delete entry";
        delBtn.addEventListener("click", () => {
            transactions = transactions.filter((item) => item.id !== tx.id);
            if (editingId === tx.id) resetForm();
            saveData();
            renderList();
        });

        right.appendChild(amount);
        right.appendChild(editBtn);
        right.appendChild(delBtn);

        li.appendChild(info);
        li.appendChild(right);
        txList.appendChild(li);
    });
}

txForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const amount = Number(amountInput.value);
    if (!Number.isFinite(amount) || amount <= 0) return;

    const payload = {
        type: typeInput.value,
        amount,
        category: categoryInput.value,
        date: dateInput.value || todayISO(),
        note: noteInput.value.trim()
    };

    if (editingId !== null) {
        transactions = transactions.map((t) =>
            t.id === editingId ? { ...t, ...payload } : t
        );
    } else {
        transactions.unshift({
            id: Date.now(),
            ...payload
        });
    }

    saveData();
    resetForm();
    renderList();
});

cancelEditBtn.addEventListener("click", resetForm);

saveBudgetBtn.addEventListener("click", () => {
    const val = Number(budgetInput.value);
    monthlyBudget = Number.isFinite(val) && val > 0 ? val : 0;
    saveData();
    renderList();
});

searchInput.addEventListener("input", (e) => {
    searchTerm = e.target.value.trim();
    renderList();
});

pillBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
        pillBtns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        activeTypeFilter = btn.dataset.type;
        renderList();
    });
});

exportBtn.addEventListener("click", () => {
    const data = { monthlyBudget, transactions };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `spendwise-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
});

importInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        try {
            const parsed = JSON.parse(reader.result);
            if (Array.isArray(parsed)) {
                transactions = parsed;
            } else if (parsed && Array.isArray(parsed.transactions)) {
                transactions = parsed.transactions;
                if (typeof parsed.monthlyBudget === "number") {
                    monthlyBudget = parsed.monthlyBudget;
                    budgetInput.value = monthlyBudget > 0 ? monthlyBudget : "";
                }
            } else {
                throw new Error("Invalid file");
            }
            saveData();
            renderList();
        } catch {
            alert("Please select a valid SpendWise JSON backup file.");
        }
    };
    reader.readAsText(file);
    e.target.value = "";
});

clearAllBtn.addEventListener("click", () => {
    if (!transactions.length) return;
    if (confirm("Delete all transactions and reset monthly budget?")) {
        transactions = [];
        monthlyBudget = 0;
        budgetInput.value = "";
        saveData();
        resetForm();
        renderList();
    }
});

renderList();