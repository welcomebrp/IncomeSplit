const STORAGE_KEY = "income_split_categories_v1";

const COLOR_PALETTE = [
  "#10b981",
  "#4f46e5",
  "#f59e0b",
  "#64748b",
  "#ec4899",
  "#0ea5e9",
  "#8b5cf6",
  "#ef4444",
  "#14b8a6",
  "#f97316",
];

const DEFAULT_CATEGORIES = [
  { id: "saving", label: "सेभिङ", percent: 20, color: "#10b981" },
  { id: "investment", label: "इन्भेस्टमेन्ट", percent: 40, color: "#4f46e5" },
  { id: "household", label: "घरायसी खर्च", percent: 20, color: "#f59e0b" },
  { id: "remaining", label: "बाँकी", percent: 20, color: "#64748b" },
];

const incomeInput = document.getElementById("incomeInput");
const clearBtn = document.getElementById("clearBtn");
const breakdownList = document.getElementById("breakdownList");
const pieChart = document.getElementById("pieChart");
const chartTooltip = document.getElementById("chartTooltip");

const openSettingsBtn = document.getElementById("openSettingsBtn");
const settingsModal = document.getElementById("settingsModal");
const closeSettingsBtn = document.getElementById("closeSettingsBtn");
const cancelSettingsBtn = document.getElementById("cancelSettingsBtn");
const saveSettingsBtn = document.getElementById("saveSettingsBtn");
const resetDefaultBtn = document.getElementById("resetDefaultBtn");
const addCategoryBtn = document.getElementById("addCategoryBtn");
const settingsList = document.getElementById("settingsList");
const totalStatus = document.getElementById("totalStatus");

const numberFormatter = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 2,
});

let categories = loadCategories();
let draftCategories = [];

function cloneCategories(list) {
  return list.map((item) => ({ ...item }));
}

function loadCategories() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneCategories(DEFAULT_CATEGORIES);

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return cloneCategories(DEFAULT_CATEGORIES);
    }

    const valid = parsed.every(
      (item) =>
        item &&
        typeof item.label === "string" &&
        item.label.trim() !== "" &&
        typeof item.percent === "number" &&
        Number.isFinite(item.percent) &&
        item.percent >= 0
    );

    if (!valid) return cloneCategories(DEFAULT_CATEGORIES);

    return parsed.map((item, idx) => ({
      id: item.id || `cat_${Date.now()}_${idx}`,
      label: item.label.trim(),
      percent: item.percent,
      color: item.color || COLOR_PALETTE[idx % COLOR_PALETTE.length],
    }));
  } catch {
    return cloneCategories(DEFAULT_CATEGORIES);
  }
}

function saveCategories(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

function formatCurrency(value) {
  return `Rs. ${numberFormatter.format(value)}`;
}

function formatPercent(value) {
  return `${numberFormatter.format(value)}%`;
}

function getIncomeValue() {
  const parsed = parseFloat(incomeInput.value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 0;
  }
  return parsed;
}

function polarToCartesian(cx, cy, radius, angleInDegrees) {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(angleInRadians),
    y: cy + radius * Math.sin(angleInRadians),
  };
}

function createSlicePath(cx, cy, radius, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, radius, endAngle);
  const end = polarToCartesian(cx, cy, radius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
  return [
    "M", cx, cy,
    "L", start.x, start.y,
    "A", radius, radius, 0, largeArcFlag, 0, end.x, end.y,
    "Z",
  ].join(" ");
}

function setActiveCategory(activeId, income) {
  const items = breakdownList.querySelectorAll(".split-item");
  items.forEach((item) => {
    item.classList.toggle("active", item.dataset.id === activeId);
  });

  const slices = pieChart.querySelectorAll(".pie-slice");
  slices.forEach((slice) => {
    const isMatch = slice.dataset.id === activeId;
    slice.classList.toggle("active", isMatch);
    slice.style.opacity = activeId && !isMatch ? "0.7" : "1";
  });

  if (activeId) {
    const cat = categories.find((c) => c.id === activeId);
    if (cat) {
      const amount = (income * cat.percent) / 100;
      chartTooltip.textContent = `${cat.label} (${formatPercent(cat.percent)}): ${formatCurrency(amount)}`;
      chartTooltip.hidden = false;
      return;
    }
  }
  chartTooltip.hidden = true;
}

function renderBreakdown(income) {
  breakdownList.innerHTML = "";

  categories.forEach((cat) => {
    const amount = (income * cat.percent) / 100;

    const item = document.createElement("div");
    item.className = "split-item";
    item.dataset.id = cat.id;

    const left = document.createElement("div");
    left.className = "item-left";

    const dot = document.createElement("span");
    dot.className = "dot";
    dot.style.backgroundColor = cat.color;

    const name = document.createElement("span");
    name.className = "item-name";
    name.textContent = cat.label;

    const percent = document.createElement("span");
    percent.className = "item-percent";
    percent.textContent = formatPercent(cat.percent);

    const amountEl = document.createElement("span");
    amountEl.className = "item-amount";
    amountEl.textContent = formatCurrency(amount);

    left.append(dot, name, percent);
    item.append(left, amountEl);

    item.addEventListener("mouseenter", () => {
      const currentIncome = getIncomeValue();
      if (currentIncome > 0) {
        setActiveCategory(cat.id, currentIncome);
      }
    });
    item.addEventListener("mouseleave", () => {
      setActiveCategory(null, getIncomeValue());
    });

    breakdownList.appendChild(item);
  });
}

function renderPieChart(income) {
  const cx = 110;
  const cy = 110;
  const radius = 94;
  const svgNS = "http://www.w3.org/2000/svg";

  pieChart.innerHTML = "";

  const activeCategories = categories.filter((cat) => cat.percent > 0);

  if (income <= 0 || activeCategories.length === 0) {
    const emptyCircle = document.createElementNS(svgNS, "circle");
    emptyCircle.setAttribute("cx", cx);
    emptyCircle.setAttribute("cy", cy);
    emptyCircle.setAttribute("r", radius);
    emptyCircle.setAttribute("fill", "#e5e7eb");
    pieChart.appendChild(emptyCircle);

    const emptyText = document.createElementNS(svgNS, "text");
    emptyText.setAttribute("x", cx);
    emptyText.setAttribute("y", cy);
    emptyText.setAttribute("text-anchor", "middle");
    emptyText.setAttribute("dominant-baseline", "central");
    emptyText.setAttribute("fill", "#6b7280");
    emptyText.setAttribute("font-size", "13");
    emptyText.setAttribute("font-weight", "600");
    emptyText.textContent = "आम्दानी राख्नुहोस्";
    pieChart.appendChild(emptyText);
    return;
  }

  const totalPercent = activeCategories.reduce((sum, cat) => sum + cat.percent, 0);
  let currentAngle = 0;

  activeCategories.forEach((cat) => {
    const share = cat.percent / totalPercent;
    const sliceAngle = share * 360;
    const endAngle = currentAngle + sliceAngle;

    let shape;
    if (sliceAngle >= 359.99) {
      shape = document.createElementNS(svgNS, "circle");
      shape.setAttribute("cx", cx);
      shape.setAttribute("cy", cy);
      shape.setAttribute("r", radius);
    } else {
      shape = document.createElementNS(svgNS, "path");
      shape.setAttribute("d", createSlicePath(cx, cy, radius, currentAngle, endAngle));
      shape.setAttribute("stroke", "#ffffff");
      shape.setAttribute("stroke-width", "2.5");
    }

    shape.setAttribute("fill", cat.color);
    shape.setAttribute("class", "pie-slice");
    shape.dataset.id = cat.id;

    shape.addEventListener("mouseenter", () => setActiveCategory(cat.id, getIncomeValue()));
    shape.addEventListener("mouseleave", () => setActiveCategory(null, getIncomeValue()));

    pieChart.appendChild(shape);

    if (share >= 0.06) {
      const labelRadius = sliceAngle >= 359.99 ? 0 : radius * 0.62;
      const midAngle = currentAngle + sliceAngle / 2;
      const labelPos =
        labelRadius === 0
          ? { x: cx, y: cy }
          : polarToCartesian(cx, cy, labelRadius, midAngle);

      const label = document.createElementNS(svgNS, "text");
      label.setAttribute("x", labelPos.x);
      label.setAttribute("y", labelPos.y);
      label.setAttribute("class", "pie-label");
      label.textContent = formatPercent(cat.percent);
      pieChart.appendChild(label);
    }

    currentAngle = endAngle;
  });
}

function updateUI() {
  const income = getIncomeValue();
  clearBtn.hidden = incomeInput.value.trim() === "";
  renderBreakdown(income);
  renderPieChart(income);
}

/* Settings Modal Logic */
function getNextAvailableColor(list) {
  const used = new Set(list.map((c) => c.color));
  return COLOR_PALETTE.find((color) => !used.has(color)) || COLOR_PALETTE[list.length % COLOR_PALETTE.length];
}

function updateTotalStatus() {
  const total = draftCategories.reduce((sum, cat) => {
    const val = Number(cat.percent);
    return sum + (Number.isFinite(val) ? val : 0);
  }, 0);

  const roundedTotal = Math.round(total * 100) / 100;
  const allNamesValid = draftCategories.every((cat) => cat.label.trim() !== "");
  const allPercentsValid = draftCategories.every(
    (cat) => typeof cat.percent === "number" && Number.isFinite(cat.percent) && cat.percent >= 0
  );
  const isHundred = Math.abs(roundedTotal - 100) < 0.001;
  const isValid = isHundred && allNamesValid && allPercentsValid && draftCategories.length > 0;

  totalStatus.className = `total-bar ${isValid ? "valid" : "invalid"}`;

  const leftText = document.createElement("span");
  leftText.textContent = `जम्मा: ${formatPercent(roundedTotal)}`;

  const rightText = document.createElement("span");
  if (!allPercentsValid) {
    rightText.textContent = "प्रतिशत राख्नुहोस्";
  } else if (isHundred) {
    rightText.textContent = allNamesValid ? "ठीक छ" : "शीर्षक खाली छ";
  } else if (roundedTotal < 100) {
    const diff = Math.round((100 - roundedTotal) * 100) / 100;
    rightText.textContent = `${formatPercent(diff)} बाँकी छ`;
  } else {
    const diff = Math.round((roundedTotal - 100) * 100) / 100;
    rightText.textContent = `${formatPercent(diff)} बढी छ`;
  }

  totalStatus.innerHTML = "";
  totalStatus.append(leftText, rightText);

  saveSettingsBtn.disabled = !isValid;
}

function renderSettingsRows(focusLast = false) {
  settingsList.innerHTML = "";

  draftCategories.forEach((cat, index) => {
    const row = document.createElement("div");
    row.className = "settings-row";

    const colorBtn = document.createElement("button");
    colorBtn.type = "button";
    colorBtn.className = "color-dot-btn";
    colorBtn.style.backgroundColor = cat.color;
    colorBtn.title = "रङ बदल्नुहोस्";
    colorBtn.setAttribute("aria-label", "रङ बदल्नुहोस्");
    colorBtn.addEventListener("click", () => {
      const currentIdx = COLOR_PALETTE.indexOf(cat.color);
      cat.color = COLOR_PALETTE[(currentIdx + 1) % COLOR_PALETTE.length];
      colorBtn.style.backgroundColor = cat.color;
    });

    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.className = "name-input";
    nameInput.value = cat.label;
    nameInput.placeholder = "शीर्षक (जस्तै: बचत)";
    nameInput.addEventListener("input", (e) => {
      cat.label = e.target.value;
      updateTotalStatus();
    });

    const percentBox = document.createElement("div");
    percentBox.className = "percent-box";

    const percentInput = document.createElement("input");
    percentInput.type = "number";
    percentInput.className = "percent-input";
    percentInput.min = "0";
    percentInput.max = "100";
    percentInput.step = "any";
    percentInput.value = Number.isFinite(cat.percent) ? cat.percent : "";
    percentInput.addEventListener("input", (e) => {
      const val = parseFloat(e.target.value);
      cat.percent = Number.isFinite(val) && val >= 0 ? val : NaN;
      updateTotalStatus();
    });

    const percentSymbol = document.createElement("span");
    percentSymbol.className = "percent-symbol";
    percentSymbol.textContent = "%";
    percentBox.append(percentInput, percentSymbol);

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "remove-row-btn";
    removeBtn.textContent = "×";
    removeBtn.setAttribute("aria-label", "हटाउनुहोस्");
    removeBtn.disabled = draftCategories.length <= 1;
    removeBtn.addEventListener("click", () => {
      if (draftCategories.length <= 1) return;
      draftCategories.splice(index, 1);
      renderSettingsRows();
    });

    row.append(colorBtn, nameInput, percentBox, removeBtn);
    settingsList.appendChild(row);

    if (focusLast && index === draftCategories.length - 1) {
      nameInput.focus();
    }
  });

  updateTotalStatus();
}

function openSettings() {
  draftCategories = cloneCategories(categories);
  renderSettingsRows();
  settingsModal.hidden = false;
}

function closeSettings() {
  settingsModal.hidden = true;
}

openSettingsBtn.addEventListener("click", openSettings);
closeSettingsBtn.addEventListener("click", closeSettings);
cancelSettingsBtn.addEventListener("click", closeSettings);

settingsModal.addEventListener("click", (e) => {
  if (e.target === settingsModal) {
    closeSettings();
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !settingsModal.hidden) {
    closeSettings();
  }
});

addCategoryBtn.addEventListener("click", () => {
  const currentTotal = draftCategories.reduce(
    (sum, cat) => sum + (Number.isFinite(cat.percent) ? cat.percent : 0),
    0
  );
  const suggestedPercent = currentTotal < 100 ? Math.round((100 - currentTotal) * 100) / 100 : 0;

  draftCategories.push({
    id: `cat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    label: "",
    percent: suggestedPercent,
    color: getNextAvailableColor(draftCategories),
  });
  renderSettingsRows(true);
});

resetDefaultBtn.addEventListener("click", () => {
  draftCategories = cloneCategories(DEFAULT_CATEGORIES);
  renderSettingsRows();
});

saveSettingsBtn.addEventListener("click", () => {
  categories = draftCategories.map((cat) => ({
    id: cat.id,
    label: cat.label.trim(),
    percent: Math.round(cat.percent * 100) / 100,
    color: cat.color,
  }));
  saveCategories(categories);
  closeSettings();
  setActiveCategory(null, getIncomeValue());
  updateUI();
});

incomeInput.addEventListener("input", updateUI);

clearBtn.addEventListener("click", () => {
  incomeInput.value = "";
  setActiveCategory(null, 0);
  updateUI();
  incomeInput.focus();
});

updateUI();
