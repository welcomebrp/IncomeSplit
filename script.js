const CATEGORIES = [
  { key: "saving", label: "सेभिङ", percent: 20, color: "#10b981" },
  { key: "investment", label: "इन्भेस्टमेन्ट", percent: 40, color: "#4f46e5" },
  { key: "household", label: "घरायसी खर्च", percent: 20, color: "#f59e0b" },
  { key: "remaining", label: "बाँकी", percent: 20, color: "#64748b" },
];

const incomeInput = document.getElementById("incomeInput");
const clearBtn = document.getElementById("clearBtn");
const pieChart = document.getElementById("pieChart");
const chartTooltip = document.getElementById("chartTooltip");
const splitItems = document.querySelectorAll(".split-item");

const numberFormatter = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 2,
});

function formatCurrency(value) {
  return `Rs. ${numberFormatter.format(value)}`;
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

function setActiveCategory(activeKey, income) {
  splitItems.forEach((item) => {
    item.classList.toggle("active", item.dataset.key === activeKey);
  });

  const slices = pieChart.querySelectorAll(".pie-slice");
  slices.forEach((slice) => {
    const isMatch = slice.dataset.key === activeKey;
    slice.classList.toggle("active", isMatch);
    slice.style.opacity = activeKey && !isMatch ? "0.7" : "1";
  });

  if (activeKey) {
    const cat = CATEGORIES.find((c) => c.key === activeKey);
    const amount = (income * cat.percent) / 100;
    chartTooltip.textContent = `${cat.label} (${cat.percent}%): ${formatCurrency(amount)}`;
    chartTooltip.hidden = false;
  } else {
    chartTooltip.hidden = true;
  }
}

function renderPieChart(income) {
  const cx = 110;
  const cy = 110;
  const radius = 94;
  const svgNS = "http://www.w3.org/2000/svg";

  pieChart.innerHTML = "";

  if (income <= 0) {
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

  let currentAngle = 0;

  CATEGORIES.forEach((cat) => {
    const sliceAngle = (cat.percent / 100) * 360;
    const endAngle = currentAngle + sliceAngle;

    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", createSlicePath(cx, cy, radius, currentAngle, endAngle));
    path.setAttribute("fill", cat.color);
    path.setAttribute("stroke", "#ffffff");
    path.setAttribute("stroke-width", "2.5");
    path.setAttribute("class", "pie-slice");
    path.dataset.key = cat.key;

    path.addEventListener("mouseenter", () => setActiveCategory(cat.key, getIncomeValue()));
    path.addEventListener("mouseleave", () => setActiveCategory(null, getIncomeValue()));

    pieChart.appendChild(path);

    const midAngle = currentAngle + sliceAngle / 2;
    const labelPos = polarToCartesian(cx, cy, radius * 0.62, midAngle);
    const label = document.createElementNS(svgNS, "text");
    label.setAttribute("x", labelPos.x);
    label.setAttribute("y", labelPos.y);
    label.setAttribute("class", "pie-label");
    label.textContent = `${cat.percent}%`;
    pieChart.appendChild(label);

    currentAngle = endAngle;
  });
}

function updateUI() {
  const income = getIncomeValue();
  clearBtn.hidden = incomeInput.value.trim() === "";

  CATEGORIES.forEach((cat) => {
    const amount = (income * cat.percent) / 100;
    const amountEl = document.getElementById(`amount-${cat.key}`);
    amountEl.textContent = formatCurrency(amount);
  });

  renderPieChart(income);
}

incomeInput.addEventListener("input", updateUI);

clearBtn.addEventListener("click", () => {
  incomeInput.value = "";
  setActiveCategory(null, 0);
  updateUI();
  incomeInput.focus();
});

splitItems.forEach((item) => {
  item.addEventListener("mouseenter", () => {
    const income = getIncomeValue();
    if (income > 0) {
      setActiveCategory(item.dataset.key, income);
    }
  });
  item.addEventListener("mouseleave", () => {
    setActiveCategory(null, getIncomeValue());
  });
});

updateUI();
