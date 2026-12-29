// src/company/model.ts
var DEFAULT_SETTINGS = {
  currency: "SYP",
  commissionPercent: 7,
  commissionMode: "percent",
  commissionFixed: 1e3,
  dollarRate: 15e3,
  bookLimit: 150,
  dayStart: "00:00",
  dayEnd: "00:00",
  dailyClosePolicy: "carry",
  city: "\u0637\u0631\u0637\u0648\u0633",
  latitude: 34.889,
  longitude: 35.886
};
function createCompanySeed(now = Date.now()) {
  const day = 24 * 60 * 60 * 1e3;
  return {
    version: 2,
    companyId: "TARTOUS",
    name: "\u0634\u0631\u0643\u0629 \u0627\u0644\u0646\u0645\u0648\u0630\u062C",
    office: "\u0645\u0643\u062A\u0628 \u0637\u0631\u0637\u0648\u0633",
    manager: { name: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0634\u0631\u0643\u0629", username: "manager", password: "manager123" },
    settings: { ...DEFAULT_SETTINGS },
    subscription: {
      plan: "\u0628\u0627\u0642\u0629 \u0627\u0644\u0645\u0643\u062A\u0628 \u0627\u0644\u0648\u0627\u062D\u062F",
      status: "active",
      startedAt: now - 20 * day,
      endsAt: now + 40 * day
    },
    supervisors: [
      { id: "desk-1", name: "\u0645\u0634\u0631\u0641 \u0627\u0644\u0645\u0643\u062A\u0628", phone: "0933500001", username: "supervisor1", password: "super123", active: true },
      { id: "desk-2", name: "\u0645\u0634\u0631\u0641 \u0627\u0644\u0645\u0633\u0627\u0621", phone: "0933500002", username: "supervisor2", password: "super123", active: true }
    ],
    shifts: []
  };
}

// src/desk/demo.ts
var SETTINGS = {
  branch: "\u0634\u0631\u0643\u0629 \u0627\u0644\u0646\u0645\u0648\u0630\u062C \xB7 \u0645\u0643\u062A\u0628 \u0637\u0631\u0637\u0648\u0633"
};
var DEBTS = [
  {
    id: "debt-souq",
    party: "\u0639\u0645\u064A\u0644 \u0627\u0644\u0633\u0648\u0642",
    phone: "0933101031",
    place: "\u0633\u0648\u0642 \u0628\u0633\u0627\u0645 \u062D\u0645\u0634\u0648",
    direction: "\u0644\u0644\u0645\u0643\u062A\u0628",
    amount: 2e4,
    settled: 0,
    at: 0
  },
  {
    id: "debt-corniche",
    party: "\u0639\u0645\u064A\u0644 \u0627\u0644\u0643\u0648\u0631\u0646\u064A\u0634",
    phone: "0933101038",
    place: "\u0643\u0648\u0631\u0646\u064A\u0634",
    direction: "\u0644\u0644\u0645\u0643\u062A\u0628",
    amount: 25e3,
    settled: 1e4,
    at: 0
  },
  {
    id: "debt-fuel",
    party: "\u0645\u062D\u0637\u0629 \u0627\u0644\u0643\u0631\u0627\u062C \u0627\u0644\u0642\u062F\u064A\u0645",
    phone: "0944200011",
    place: "\u0627\u0644\u0643\u0631\u0627\u062C \u0627\u0644\u0642\u062F\u064A\u0645",
    direction: "\u0639\u0644\u0649 \u0627\u0644\u0645\u0643\u062A\u0628",
    amount: 15e3,
    settled: 15e3,
    at: 0
  }
];
var EXPENSES = [
  { id: "fuel", category: "\u0648\u0642\u0648\u062F", place: "\u0627\u0644\u0643\u0631\u0627\u062C \u0627\u0644\u0642\u062F\u064A\u0645", amount: 18e3, note: "\u062A\u0639\u0628\u0626\u0629 \u062F\u0631\u0627\u062C\u0627\u062A \u0627\u0644\u0645\u0643\u062A\u0628", at: 0 },
  { id: "phone", category: "\u0627\u062A\u0635\u0627\u0644\u0627\u062A", place: "\u0637\u0631\u0637\u0648\u0633", amount: 7e3, note: "\u062E\u0637\u0648\u0637 \u0627\u0644\u0643\u0628\u0627\u062A\u0646", at: 0 },
  { id: "service", category: "\u0635\u064A\u0627\u0646\u0629", place: "\u0643\u0631\u0627\u062C \u062C\u062F\u064A\u062F", amount: 12e3, note: "\u0625\u0637\u0627\u0631 \u062F\u0631\u0627\u062C\u0629 \u0627\u0644\u0643\u0648\u0631\u0646\u064A\u0634", at: 0 }
];
var ACTIVITY = [
  {
    id: "sham",
    kind: "\u0634\u0627\u0645 \u0643\u0627\u0634",
    party: "\u0639\u0645\u064A\u0644 \u0627\u0644\u0628\u0648\u0631\u062A\u0648",
    place: "\u0627\u0644\u0628\u0648\u0631\u062A\u0648",
    detail: "\u062A\u062D\u0648\u064A\u0644 400,000 \u0644.\u0633",
    note: "\u0633\u062C\u0644 \u062A\u0634\u063A\u064A\u0644\u064A. \u0644\u0627 \u064A\u062F\u062E\u0644 \u0627\u0644\u0625\u064A\u0631\u0627\u062F \u0648\u0644\u0627 \u0627\u0644\u0645\u0635\u0631\u0648\u0641.",
    at: 0
  },
  {
    id: "fx",
    kind: "\u062A\u0635\u0631\u064A\u0641 \u062F\u0648\u0644\u0627\u0631",
    party: "\u0645\u0643\u062A\u0628 \u0627\u0644\u0643\u0648\u0631\u0646\u064A\u0634",
    place: "\u0643\u0648\u0631\u0646\u064A\u0634",
    detail: "100 \u062F\u0648\u0644\u0627\u0631 \u0628\u0633\u0639\u0631 15,000",
    note: "\u0633\u0639\u0631 \u0627\u0644\u062A\u0635\u0631\u064A\u0641 \u0644\u0644\u0633\u062C\u0644 \u0641\u0642\u0637\u060C \u0648\u0644\u064A\u0633 \u0623\u062C\u0631\u0629 \u062A\u0648\u0635\u064A\u0644.",
    at: 0
  }
];
function stampDesk(now) {
  return {
    settings: SETTINGS,
    debts: DEBTS.map((item, index) => ({ ...item, at: now - (index + 1) * 6e4 })),
    expenses: EXPENSES.map((item, index) => ({ ...item, at: now - (index + 1) * 6e4 })),
    activity: ACTIVITY.map((item, index) => ({ ...item, at: now - (index + 1) * 6e4 }))
  };
}

// src/company/policy.ts
var DEFAULT_POLICY = {
  currency: "SYP",
  commissionPercent: 7,
  commissionMode: "percent",
  commissionFixed: 1e3,
  dollarRate: 15e3,
  bookLimit: 150,
  dayStart: "00:00",
  dayEnd: "00:00",
  dailyClosePolicy: "carry"
};
var policy = { ...DEFAULT_POLICY };
function currentCommission() {
  return policy.commissionPercent;
}
function currentCommissionMode() {
  return policy.commissionMode === "fixed" ? "fixed" : "percent";
}
function currentCommissionFixed() {
  return policy.commissionFixed;
}
function minutesOf(value) {
  const [hour, minute2] = value.split(":").map(Number);
  return (hour || 0) * 60 + (minute2 || 0);
}
function damascusParts(value) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Damascus",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(value);
  const read = (type) => parts.find((part) => part.type === type)?.value ?? "00";
  return {
    ymd: `${read("year")}-${read("month")}-${read("day")}`,
    minutes: Number(read("hour")) * 60 + Number(read("minute"))
  };
}
function shiftYmd(ymd, days) {
  const date = /* @__PURE__ */ new Date(`${ymd}T12:00:00+03:00`);
  date.setUTCDate(date.getUTCDate() + days);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Damascus",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}
function atDamascus(ymd, hhmm) {
  return Date.parse(`${ymd}T${hhmm}:00+03:00`);
}
function operatingWindowForDate(ymd) {
  const startMin = minutesOf(policy.dayStart);
  const endMin = minutesOf(policy.dayEnd);
  const start = atDamascus(ymd, policy.dayStart);
  if (startMin === endMin) return { start, end: start + 24 * 60 * 60 * 1e3 };
  if (startMin < endMin) return { start, end: atDamascus(ymd, policy.dayEnd) };
  return { start, end: atDamascus(shiftYmd(ymd, 1), policy.dayEnd) };
}
function operatingWindow(now) {
  const startMin = minutesOf(policy.dayStart);
  const endMin = minutesOf(policy.dayEnd);
  const current = damascusParts(now);
  const today = current.ymd;
  if (startMin === endMin) {
    const startYmd = current.minutes >= startMin ? today : shiftYmd(today, -1);
    return operatingWindowForDate(startYmd);
  }
  if (startMin < endMin) {
    if (current.minutes < startMin) return operatingWindowForDate(shiftYmd(today, -1));
    return operatingWindowForDate(today);
  }
  if (current.minutes >= startMin) return operatingWindowForDate(today);
  return operatingWindowForDate(shiftYmd(today, -1));
}

// src/orders/logic.ts
var BOOK_LIMIT = 150;
var INDIVIDUAL_CUSTOMER = "\u0632\u0628\u0648\u0646 \u0639\u0627\u062F\u064A";
var EMPTY_CYCLE = {
  lastClosedAt: 0,
  lastClosedDay: null,
  carriedByCaptain: {},
  closes: []
};
function officeShare(fee) {
  if (currentCommissionMode() === "fixed") return currentCommissionFixed();
  return Math.round(fee * currentCommission() / 100);
}
function customersFromOrders(orders) {
  const map = /* @__PURE__ */ new Map();
  for (const order2 of orders) {
    const stamp = order2.closedAt ?? order2.assignedAt ?? order2.registeredAt;
    const current = map.get(order2.phone);
    if (!current) {
      map.set(order2.phone, {
        name: order2.customerName,
        places: [order2.pickup, order2.dropoff],
        createdAt: order2.registeredAt,
        stamp
      });
      continue;
    }
    for (const place of [order2.pickup, order2.dropoff]) {
      if (!current.places.includes(place)) current.places.push(place);
    }
    if (order2.registeredAt < current.createdAt) current.createdAt = order2.registeredAt;
    if (stamp >= current.stamp) {
      current.stamp = stamp;
      current.name = order2.customerName;
    }
  }
  return [...map.entries()].map(([phone, item]) => ({
    id: `customer-${phone}`,
    name: item.name,
    phone,
    address: item.places.join(" \xB7 "),
    notes: "",
    category: INDIVIDUAL_CUSTOMER,
    logo: null,
    createdAt: item.createdAt
  }));
}

// src/orders/imported-customers.ts
var IMPORTED_AT = Date.UTC(2026, 11, 25);
var restaurants = [
  { name: "Galaxy Restaurant (\u0645\u0637\u0639\u0645 \u0627\u0644\u0645\u062C\u0631\u0629)", address: "\u0627\u0644\u0643\u0648\u0631\u0646\u064A\u0634 \u0627\u0644\u0628\u062D\u0631\u064A", phone: "0992 376 666" },
  { name: "Pelikan Rest", address: "", phone: "0943 110 007" },
  { name: "Salsabela Cafe & Restaurant (\u0633\u0644\u0633\u0628\u064A\u0644\u0627)", address: "\u0627\u0644\u0643\u0648\u0631\u0646\u064A\u0634 \u0627\u0644\u0628\u062D\u0631\u064A", phone: "0988 920 920" },
  { name: "\u0645\u0637\u0639\u0645 \u0627\u0644\u064A\u0645\u0642 (Yamak)", address: "", phone: "043 328 755" },
  { name: "Restaurant Le Matin De Tartous (\u0645\u0637\u0639\u0645 \u0627\u0644\u0635\u0628\u0627\u062D)", address: "\u0643\u0648\u0631\u0646\u064A\u0634 \u0627\u0644\u0628\u062D\u0631\u060C \u0645\u0642\u0627\u0628\u0644 \u0645\u062F\u062E\u0644 \u063A\u0631\u0641\u0629 \u0627\u0644\u062A\u062C\u0627\u0631\u0629", phone: "0942 220 380" },
  { name: "Marissa restaurant (\u0645\u0627\u0631\u064A\u0633\u0627)", address: "", phone: "0955 652 526" },
  { name: "\u0645\u0637\u0639\u0645 \u0646\u0627\u0631\u0629 (Nara)", address: "\u0627\u0644\u0643\u0648\u0631\u0646\u064A\u0634 \u0627\u0644\u0628\u062D\u0631\u064A", phone: "043 231 555" },
  { name: "\u0645\u0637\u0639\u0645 \u0645\u0633\u0627\u064A\u0627 \u0637\u0631\u0637\u0648\u0633 (Massaya)", address: "\u0643\u0648\u0631\u0646\u064A\u0634 \u0627\u0644\u0628\u062D\u0631 \u063A\u0631\u0628 \u0628\u0631\u062C \u0634\u0627\u0647\u064A\u0646", phone: "0955 885 222" },
  { name: "Swan Rest (\u0645\u0637\u0639\u0645 \u0633\u0648\u0627\u0646)", address: "\u0627\u0644\u0643\u0648\u0631\u0646\u064A\u0634 \u0627\u0644\u0628\u062D\u0631\u064A\u060C \u0645\u0642\u0627\u0628\u0644 \u0641\u0646\u062F\u0642 \u0627\u0644\u0631\u0648\u064A\u0627\u0644", phone: "0943 110 008 / 0943 110 007" },
  { name: "\u0645\u0637\u0639\u0645 \u0645\u064A\u0643\u0627\u0646\u0648\u0633", address: "\u0637\u0631\u0637\u0648\u0633 - \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F - \u0627\u0644\u0628\u0631\u063A\u0644\u064A\u0629", phone: "0945 598 870 / 0933 595 995 / 0980 272 635" },
  { name: "Cello", address: "\u0645\u0646\u0637\u0642\u0629 \u062C\u0648\u0646\u0627\u062F\u0627", phone: "0991 588 888 / 018 9898" },
  { name: "\u0645\u0637\u0639\u0645 \u0627\u0644\u0634\u064A\u0641 \u064A\u0648\u0633\u0641", address: "\u0645\u0648\u0644 \u0627\u0644\u062D\u0645\u0631\u0627\u062A", phone: "0947 886 244" },
  { name: "\u0645\u0637\u0639\u0645 \u0627\u0644\u064A\u0645", address: "\u0627\u0644\u0643\u0648\u0631\u0646\u064A\u0634 \u0627\u0644\u0628\u062D\u0631\u064A - \u062C\u0627\u0646\u0628 \u062C\u0648\u0646\u0627\u062F\u0627", phone: "0962 379 090" },
  { name: "\u0645\u0637\u0639\u0645 \u0648\u0643\u0627\u0641\u064A\u0647 \u0627\u0631\u0627\u062F\u0648\u0633", address: "\u0627\u0644\u0643\u0648\u0631\u0646\u064A\u0634 \u0627\u0644\u0628\u062D\u0631\u064A\u060C \u063A\u0631\u0628 \u0628\u0631\u062C \u0634\u0627\u0647\u064A\u0646 \u0628\u062C\u0627\u0646\u0628 \u0627\u0644\u0634\u064A\u0631\u0627\u062A\u0648\u0646", phone: "043 214 882" },
  { name: "\u0645\u0637\u0639\u0645 \u0637\u0644\u064A\u0637\u0644\u0629 (\u062A\u0648\u0644\u064A\u062F\u0648)", address: "\u0627\u0644\u0643\u0648\u0631\u0646\u064A\u0634 \u0627\u0644\u0628\u062D\u0631\u064A", phone: "0999 468 106" },
  { name: "\u0627\u0644\u0648\u0627\u062F\u064A \u0627\u0644\u0623\u062E\u0636\u0631 (\u0646\u0647\u0631 \u0627\u0644\u062E\u0648\u0627\u0628\u064A)", address: "\u0646\u0647\u0631 \u0627\u0644\u062E\u0648\u0627\u0628\u064A", phone: "018 444 5666 / 018 444 5566" },
  { name: "VIP Fast Food", address: "\u0627\u0644\u062D\u0645\u0631\u0627\u062A - \u062E\u0644\u0641 \u0645\u0641\u0631\u0648\u0634\u0627\u062A \u0627\u0644\u0639\u062C\u064A \u062C\u0627\u0646\u0628 \u0645\u0634\u0641\u0649 \u0646\u0632\u064A\u0647 \u0625\u0628\u0631\u0627\u0647\u064A\u0645", phone: "0930 413 363" },
  { name: "\u0645\u0637\u0639\u0645 \u0641\u0631\u0648\u062C \u0623\u0628\u0648 \u0639\u0644\u064A", address: "\u0634\u0627\u0631\u0639 \u0627\u0644\u062B\u0648\u0631\u0629 / \u062F\u0648\u0627\u0631 \u0627\u0644\u063A\u0645\u0642\u0629", phone: "" },
  { name: "Crystal Cafe", address: "\u0627\u0644\u0643\u0648\u0631\u0646\u064A\u0634 \u0627\u0644\u0628\u062D\u0631\u064A", phone: "0981 698 789 / 0943 400 077" },
  { name: "Ocean Restaurant", address: "\u0627\u0644\u0631\u0645\u0627\u0644 \u0627\u0644\u0630\u0647\u0628\u064A\u0629", phone: "0991 333 777" }
];
var pharmacies = [
  { name: "Amaly Pharma (\u0627\u0645\u0644\u064A \u0641\u0627\u0631\u0645\u0627)", address: "\u0645\u062F\u064A\u0646\u0629 \u0637\u0631\u0637\u0648\u0633", phone: "0939 222 268" },
  { name: "\u0648\u0644\u0627\u0621 \u0641\u0627\u0631\u0645\u0627", address: "\u0645\u062F\u064A\u0646\u0629 \u0637\u0631\u0637\u0648\u0633", phone: "0938 601 100" },
  { name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0627\u0644\u0627\u0645\u0644 (Alamal Pharmacy)", address: "\u0645\u062F\u064A\u0646\u0629 \u0637\u0631\u0637\u0648\u0633 - \u0627\u0644\u0631\u0627\u062F\u0627\u0631", phone: "0998 569 728" },
  { name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0644\u064A\u0646\u0627 \u0641\u0627\u0631\u0645\u0627", address: "\u0645\u062F\u064A\u0646\u0629 \u0637\u0631\u0637\u0648\u0633", phone: "" },
  { name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u064A\u0627\u0631\u0627", address: "\u0645\u062F\u064A\u0646\u0629 \u0637\u0631\u0637\u0648\u0633", phone: "" },
  { name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u062D\u0633\u0627\u0645", address: "\u0645\u062F\u064A\u0646\u0629 \u0637\u0631\u0637\u0648\u0633 - \u0634\u0627\u0631\u0639 \u0627\u0644\u062B\u0648\u0631\u0629 (24 \u0633\u0627\u0639\u0629)", phone: "" },
  { name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0644\u0627\u0646\u0627 \u0642\u0631\u0641\u0648\u0644", address: "\u0645\u062F\u064A\u0646\u0629 \u0637\u0631\u0637\u0648\u0633 - \u0634\u0627\u0631\u0639 \u0627\u0644\u062B\u0648\u0631\u0629", phone: "" },
  { name: "\u0627\u0644\u0635\u064A\u062F\u0644\u064A\u0629 \u0627\u0644\u0645\u0631\u0643\u0632\u064A\u0629", address: "\u0645\u062F\u064A\u0646\u0629 \u0637\u0631\u0637\u0648\u0633 - \u0627\u0644\u0643\u0648\u0631\u0646\u064A\u0634 \u0627\u0644\u0634\u0631\u0642\u064A \u0645\u0642\u0627\u0628\u0644 \u0645\u0631\u0643\u0632 \u0633\u064A\u0631\u064A\u0627\u062A\u064A\u0644", phone: "0985 024 881" },
  { name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0633\u0644\u0627\u0641\u0647", address: "\u0645\u062F\u064A\u0646\u0629 \u0637\u0631\u0637\u0648\u0633 - \u0634\u0627\u0631\u0639 \u0627\u0644\u062B\u0648\u0631\u0629 - \u0627\u0644\u0647\u0646\u0643\u0627\u0631 \u0634\u0631\u0642 \u062F\u0648\u0627\u0631 \u0627\u0644\u0633\u0639\u062F\u064A", phone: "043 255 9258 / 0933 483 474" },
  { name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0631\u0634\u0627 \u0645\u062D\u0645\u062F \u062D\u0633\u064A\u0646", address: "\u0645\u062F\u064A\u0646\u0629 \u0637\u0631\u0637\u0648\u0633 - \u0634\u0627\u0631\u0639 \u0627\u0644\u062B\u0648\u0631\u0629 - \u0627\u0644\u0627\u0646\u0634\u0627\u0621\u0627\u062A \u0645\u0642\u0627\u0628\u0644 \u0645\u062F\u0631\u0633\u0629 \u0627\u0644\u0634\u0647\u064A\u062F \u0627\u0646\u0633 \u062D\u064A\u062F\u0631", phone: "043 224 518 / 0930 075 762" },
  { name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0627\u0645\u0627\u0646\u064A \u062D\u0631\u0628\u0647", address: "\u0645\u062F\u064A\u0646\u0629 \u0637\u0631\u0637\u0648\u0633 - \u0634\u0627\u0631\u0639 \u0627\u0644\u0643\u0631\u0627\u0645\u0629 - \u0627\u0644\u063A\u0645\u0642\u0629 \u0627\u0644\u0634\u0631\u0642\u064A\u0629 \u062E\u0644\u0641 \u0645\u0641\u0631\u0648\u0634\u0627\u062A \u0632\u0648\u0627\u064A\u0627", phone: "043 616 696 / 0930 163 140" },
  { name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0628\u0627\u0633\u0644 \u0627\u062D\u0645\u062F \u0639\u0644\u064A", address: "\u0645\u062F\u064A\u0646\u0629 \u0637\u0631\u0637\u0648\u0633 - \u0627\u0644\u0643\u0648\u0631\u0646\u064A\u0634 \u0627\u0644\u0628\u062D\u0631\u064A - \u0646\u0647\u0627\u064A\u0629 \u0646\u0647\u0631 \u0627\u0644\u063A\u0645\u0642\u0629", phone: "043 370 503 / 0932 013 878" },
  { name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0631\u0644\u0649 \u0627\u0644\u062C\u0646\u064A\u062F\u064A", address: "\u0645\u062F\u064A\u0646\u0629 \u0637\u0631\u0637\u0648\u0633 - \u0634\u0627\u0631\u0639 \u0627\u0644\u062B\u0648\u0631\u0629 - \u062C\u0646\u0648\u0628 \u0641\u0646\u062F\u0642 \u0643\u064A\u0644\u0648\u0628\u0627\u062A\u0631\u0627", phone: "043 360 724 / 0932 046 462" },
  { name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0645\u064A\u0633\u0644\u0648\u0646", address: "\u0645\u062F\u064A\u0646\u0629 \u0637\u0631\u0637\u0648\u0633 - \u0634\u0627\u0631\u0639 \u0645\u064A\u0633\u0644\u0648\u0646 \u0634\u0645\u0627\u0644 \u063A\u0631\u0628 \u0645\u062F\u0631\u0633\u0629 \u0627\u0644\u0645\u062A\u0641\u0648\u0642\u064A\u0646", phone: "043 223 3121 / 0934 389 830" },
  { name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0623\u064A\u0627\u0633", address: "\u062F\u0648\u064A\u0631 \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F", phone: "0998 912 812" },
  { name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0631\u0645\u0636\u0627\u0646 \u064A\u0648\u0633\u0641 \u064A\u0648\u0633\u0641", address: "\u062F\u0648\u064A\u0631 \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F - \u0637\u0631\u064A\u0642 \u062F\u0648\u064A\u0631 \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F", phone: "2736106" },
  { name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0646\u062C\u0644\u0627\u0621", address: "\u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F - \u0645\u062F\u062E\u0644 \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F", phone: "0934 564 134" },
  { name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0641\u0631\u062D \u0633\u0644\u0648\u0645", address: "\u062F\u0648\u064A\u0631 \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F", phone: "0937 051 870" },
  { name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0627\u0644\u0645\u062C\u062F", address: "\u062F\u0648\u064A\u0631 \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F - \u0637\u0631\u064A\u0642 \u062F\u0648\u064A\u0631 \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F", phone: "0936 654 416" },
  { name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F", address: "\u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F", phone: "0933 672 476" },
  { name: "\u0635\u064A\u062F\u0644\u064A\u0629 (\u062F\u0648\u064A\u0631 - 24 \u0633\u0627\u0639\u0629)", address: "\u062F\u0648\u064A\u0631 \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F", phone: "0937 005 223" },
  { name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0633\u0627\u0631\u0629 \u0633\u0644\u064A\u0645\u0627\u0646", address: "\u062F\u0648\u064A\u0631 \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F - \u0637\u0631\u064A\u0642 \u062F\u0648\u064A\u0631 \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F \u0642\u0631\u0628 \u0627\u0644\u0645\u062F\u0631\u0633\u0629", phone: "0998 527 527" },
  { name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0627\u0644\u0641\u0624\u0627\u062F", address: "\u062F\u0648\u064A\u0631 \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F - \u0628\u0639\u062F \u0646\u0647\u0627\u064A\u0629 \u0627\u0644\u0645\u0646\u0635\u0641 - \u0645\u0642\u0627\u0628\u0644 \u0639\u064A\u0627\u062F\u0629 \u062F. \u0645\u0639\u0646 \u0639\u0628\u0627\u0633", phone: "0994 764 089" },
  { name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u063A\u062F\u064A\u0631 \u0645\u062D\u0645\u062F \u0633\u0642\u0648\u0631", address: "\u0645\u0641\u0631\u0642 \u062F\u0648\u064A\u0631 \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F - \u0637\u0631\u064A\u0642 \u0639\u0627\u0645 \u0637\u0631\u0637\u0648\u0633 \u0627\u0644\u062F\u0631\u064A\u0643\u064A\u0634", phone: "0986 930 173" },
  { name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0646\u0648\u0631 \u062D\u0648\u0631\u0627\u0646\u064A", address: "\u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F - \u0645\u062F\u062E\u0644 \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F", phone: "" }
];
var exchanges = [
  { name: "\u0632\u0645\u0632\u0645 \u0644\u0644\u0635\u0631\u0627\u0641\u0629 (Zamzam Exchange)", address: "\u0634\u0627\u0631\u0639 \u0627\u0644\u062B\u0648\u0631\u0629 (\u0634\u0627\u0631\u0639 \u0627\u0644\u0628\u0646\u0648\u0643) \u062C\u0627\u0646\u0628 \u0628\u0646\u0643 \u0633\u0648\u0631\u064A\u0627 \u0648\u0627\u0644\u062E\u0644\u064A\u062C", phone: "9830 / 043 326 905 / 0951 999 701" },
  { name: "\u0634\u0631\u0643\u0629 \u0634\u062E\u0627\u0634\u064A\u0631\u0648 \u0644\u0644\u0635\u0631\u0627\u0641\u0629 \u0648\u0627\u0644\u062D\u0648\u0627\u0644\u0627\u062A", address: "\u0634\u0627\u0631\u0639 \u0627\u0644\u062B\u0648\u0631\u0629 - \u062C\u0627\u0646\u0628 \u0641\u0631\u0646\u0633\u0628\u0646\u0643", phone: "0951 333 300" },
  { name: "\u0634\u0631\u0643\u0629 \u0627\u0644\u062E\u0648\u0627\u062C\u0627 \u0644\u0644\u0635\u0631\u0627\u0641\u0629 (\u0648\u0643\u064A\u0644 \u0637\u0631\u0637\u0648\u0633)", address: "\u0633\u0648\u0642 \u0627\u0644\u0630\u0647\u0628 / \u0627\u0644\u0645\u0634\u0628\u0643\u0629 - \u062F\u0648\u0627\u0631 \u0627\u0644\u0633\u0627\u0639\u0629 \u0628\u0627\u062A\u062C\u0627\u0647 \u0633\u0648\u0642 \u0627\u0644\u0630\u0647\u0628", phone: "0933 430 988" },
  { name: "\u0625\u0631\u0633\u0627\u0644 \u0644\u0644\u062D\u0648\u0627\u0644\u0627\u062A \u0627\u0644\u0645\u0627\u0644\u064A\u0629", address: "\u0637\u0631\u0637\u0648\u0633", phone: "0930 100 970" },
  { name: "Ersal Money Transfer - Tartus", address: "\u0634\u0627\u0631\u0639 \u0627\u0644\u0645\u064A\u0646\u0627", phone: "043 321 777" },
  { name: "\u0627\u0644\u0641\u0624\u0627\u062F \u0644\u0644\u062D\u0648\u0627\u0644\u0627\u062A \u0627\u0644\u0645\u0627\u0644\u064A\u0629 (Al Fouad)", address: "\u0634\u0627\u0631\u0639 \u0627\u0644\u062B\u0648\u0631\u0629 (\u0639\u062F\u0629 \u0641\u0631\u0648\u0639)", phone: "0991 188 090" },
  { name: "\u0634\u0631\u0643\u0629 \u0627\u0644\u0647\u0631\u0645 \u0644\u0644\u062D\u0648\u0627\u0644\u0627\u062A \u0627\u0644\u0645\u0627\u0644\u064A\u0629", address: "\u0634\u0627\u0631\u0639 \u0627\u0644\u062B\u0648\u0631\u0629 / \u0639\u062F\u0629 \u0641\u0631\u0648\u0639 (\u062F\u0648\u0627\u0631 \u0627\u0644\u0634\u0631\u0637\u0629\u060C \u0633\u0648\u0642 \u0627\u0644\u0647\u0627\u0644\u060C \u0625\u0644\u062E)", phone: "043 314 790 / 043 322 223 / 043 318 488" },
  { name: "\u0637\u064A\u0641 \u0644\u0644\u0635\u0631\u0627\u0641\u0629 \u0648\u0627\u0644\u062D\u0648\u0627\u0644\u0627\u062A", address: "\u062F\u0648\u0627\u0631 \u0627\u0644\u0633\u0627\u0639\u0629 - \u0627\u0644\u0628\u0646\u0627\u0621 \u0627\u0644\u062C\u062F\u064A\u062F \u0645\u0642\u0627\u0628\u0644 \u0625\u0634\u0627\u0631\u0629 \u0627\u0644\u0645\u0631\u0648\u0631", phone: "0954 777 208" },
  { name: "\u0634\u0627\u0645 \u0644\u0644\u0635\u0631\u0627\u0641\u0629", address: "\u062D\u064A \u0627\u0644\u0628\u0631\u0627\u0646\u064A\u0629\u060C \u0634\u0627\u0631\u0639 \u0627\u0644\u0628\u0646\u0648\u0643\u060C \u062C\u0627\u0646\u0628 \u0628\u0646\u0643 \u0627\u0644\u0623\u0631\u062F\u0646 \u0633\u0648\u0631\u064A\u0627", phone: "018 222 5740 / 0987 105 067" },
  { name: "\u0645\u0633\u0627\u0631\u0627\u062A \u0627\u0643\u0633\u0628\u0631\u0633 \u0644\u0644\u0634\u062D\u0646 \u0648\u0627\u0644\u0637\u0631\u0648\u062F", address: "\u0641\u0631\u0648\u0639 \u0641\u064A \u0637\u0631\u0637\u0648\u0633 (\u0627\u0644\u0645\u0646\u0637\u0642\u0629 \u0627\u0644\u0635\u0646\u0627\u0639\u064A\u0629\u060C \u0627\u0644\u0635\u0641\u0635\u0627\u0641\u0629\u060C \u0634\u0627\u0631\u0639 \u0627\u0644\u062B\u0648\u0631\u0629\u060C \u062F\u0631\u064A\u0643\u064A\u0634)", phone: "0989 555 853" },
  { name: "\u0634\u0631\u0643\u0629 \u0627\u0644\u0642\u062F\u0645\u0648\u0633 \u0644\u0644\u0646\u0642\u0644 \u0648\u0627\u0644\u062E\u062F\u0645\u0627\u062A \u0627\u0644\u0628\u0631\u064A\u062F\u064A\u0629", address: "\u0641\u0631\u0648\u0639 \u0641\u064A \u0637\u0631\u0637\u0648\u0633 \u0648\u0627\u0644\u0645\u062D\u0627\u0641\u0638\u0629", phone: "" },
  { name: "\u0634\u0631\u0643\u0629 \u0627\u0644\u0645\u062A\u0648\u0633\u0637 \u0644\u0644\u0634\u062D\u0646 \u0627\u0644\u062F\u0648\u0644\u064A", address: "\u0643\u0648\u0631\u0646\u064A\u0634 \u0627\u0644\u0645\u0631\u0641\u0623\u060C \u0628\u0631\u062C \u0627\u0644\u0645\u0644\u0627\u062D\u0629\u060C \u0627\u0644\u0637\u0627\u0628\u0642 \u0627\u0644\u0623\u0648\u0644", phone: "" },
  { name: "\u0634\u0631\u0643\u0629 \u062F\u0631\u0629 \u0627\u0644\u0633\u0627\u062D\u0644 \u0644\u0644\u0634\u062D\u0646 \u0627\u0644\u0628\u0631\u064A", address: "\u0634\u0627\u0631\u0639 \u0627\u0644\u062B\u0648\u0631\u0629 / \u0645\u062C\u0645\u0639 \u0627\u0644\u0646\u0642\u0644 \u0627\u0644\u0628\u062D\u0631\u064A \u0648\u0627\u0644\u0628\u0631\u064A - \u0641\u0631\u0639 \u0645\u0642\u0627\u0628\u0644 \u0627\u0644\u0645\u0631\u0641\u0623", phone: "043 312 4499" },
  { name: "\u0628\u0631\u064A\u062F \u0637\u0631\u0637\u0648\u0633 (\u0627\u0644\u0645\u0624\u0633\u0633\u0629 \u0627\u0644\u0633\u0648\u0631\u064A\u0629 \u0644\u0644\u0628\u0631\u064A\u062F)", address: "\u0645\u0643\u0627\u062A\u0628 \u0627\u0644\u0628\u0631\u064A\u062F \u0641\u064A \u0627\u0644\u0645\u062F\u064A\u0646\u0629 \u0648\u0627\u0644\u0645\u062D\u0627\u0641\u0638\u0629", phone: "" }
];
function build(category, prefix, rows) {
  return rows.map((row, index) => ({
    id: `customer-${prefix}-${index + 1}`,
    name: row.name,
    phone: row.phone,
    address: row.address,
    notes: "",
    category,
    logo: null,
    createdAt: IMPORTED_AT + index
  }));
}
var IMPORTED_CUSTOMERS = [
  ...build("\u0627\u0644\u0645\u0637\u0627\u0639\u0645", "restaurant", restaurants),
  ...build("\u0635\u064A\u062F\u0644\u064A\u0627\u062A", "pharmacy", pharmacies),
  ...build("\u0634\u0631\u0643\u0627\u062A \u0635\u0631\u0627\u0641\u0629 \u0648\u0634\u062D\u0646", "exchange", exchanges)
];

// src/orders/seed.ts
var minute = 60;
function order(partial) {
  return { items: "", ...partial };
}
function createEmptyState(branch = "\u0627\u0644\u0645\u0643\u062A\u0628 \u0627\u0644\u0631\u0626\u064A\u0633\u064A") {
  return {
    version: 8,
    nextNumber: 1,
    captains: [],
    orders: [],
    customers: [],
    customerCategories: [],
    payments: [],
    debts: [],
    expenses: [],
    activity: [],
    settings: { branch },
    ...EMPTY_CYCLE
  };
}
function createSeed(now = Date.now()) {
  const ago = (seconds) => now - seconds * 1e3;
  const orders = [
    order({
      number: 1038,
      customerName: "\u0639\u0645\u064A\u0644 \u0627\u0644\u0643\u0648\u0631\u0646\u064A\u0634",
      phone: "0933101038",
      pickup: "\u0643\u0648\u0631\u0646\u064A\u0634",
      dropoff: "\u062F\u0648\u064A\u0631 \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F",
      items: "\u062F\u0648\u0627\u0621 \u0645\u0646 \u0627\u0644\u0635\u064A\u062F\u0644\u064A\u0629 \u0648\u062E\u0628\u0632",
      fee: 15e3,
      status: "waiting",
      captainId: null,
      registeredAt: ago(16 * minute + 40),
      assignedAt: null,
      closedAt: null,
      cancelReason: null,
      consumeSheet: false,
      bookNumber: null,
      override: null
    }),
    order({
      number: 1037,
      customerName: "\u0639\u0645\u064A\u0644 \u0627\u0644\u0643\u0631\u0627\u062C",
      phone: "0933101037",
      pickup: "\u0643\u0631\u0627\u062C \u062C\u062F\u064A\u062F",
      dropoff: "\u0627\u0644\u062D\u0645\u0631\u0627\u062A",
      fee: 22e3,
      status: "waiting",
      captainId: null,
      registeredAt: ago(16 * minute + 5),
      assignedAt: null,
      closedAt: null,
      cancelReason: null,
      consumeSheet: false,
      bookNumber: null,
      override: null
    }),
    order({
      number: 1041,
      customerName: "\u0639\u0645\u064A\u0644 \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F",
      phone: "0933101041",
      pickup: "\u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F",
      dropoff: "\u0633\u0648\u0642 \u0628\u0633\u0627\u0645 \u062D\u0645\u0634\u0648",
      fee: 18e3,
      status: "waiting",
      captainId: null,
      registeredAt: ago(8 * minute + 15),
      assignedAt: null,
      closedAt: null,
      cancelReason: null,
      consumeSheet: false,
      bookNumber: null,
      override: null
    }),
    order({
      number: 1039,
      customerName: "\u0639\u0645\u064A\u0644 \u0627\u0644\u062D\u0645\u0631\u0627\u062A",
      phone: "0933101039",
      pickup: "\u0627\u0644\u062D\u0645\u0631\u0627\u062A",
      dropoff: "\u0627\u0644\u0628\u0648\u0631\u062A\u0648",
      fee: 16e3,
      status: "waiting",
      captainId: null,
      registeredAt: ago(7 * minute + 40),
      assignedAt: null,
      closedAt: null,
      cancelReason: null,
      consumeSheet: false,
      bookNumber: null,
      override: null
    }),
    order({
      number: 1042,
      customerName: "\u0639\u0645\u064A\u0644 \u0627\u0644\u0643\u0631\u0627\u062C \u0627\u0644\u0642\u062F\u064A\u0645",
      phone: "0933101042",
      pickup: "\u0627\u0644\u0643\u0631\u0627\u062C \u0627\u0644\u0642\u062F\u064A\u0645",
      dropoff: "\u0645\u0641\u0631\u0642 \u0627\u0644\u062F\u0648\u064A\u0631",
      fee: 2e4,
      status: "waiting",
      captainId: null,
      registeredAt: ago(6 * minute + 42),
      assignedAt: null,
      closedAt: null,
      cancelReason: null,
      consumeSheet: false,
      bookNumber: null,
      override: null
    }),
    order({
      number: 1043,
      customerName: "\u0639\u0645\u064A\u0644 \u0637\u0631\u0637\u0648\u0633",
      phone: "0933101043",
      pickup: "\u0637\u0631\u0637\u0648\u0633",
      dropoff: "\u0643\u0648\u0631\u0646\u064A\u0634",
      fee: 17e3,
      status: "waiting",
      captainId: null,
      registeredAt: ago(5 * minute + 20),
      assignedAt: null,
      closedAt: null,
      cancelReason: null,
      consumeSheet: false,
      bookNumber: null,
      override: null
    }),
    order({
      number: 1044,
      customerName: "\u0639\u0645\u064A\u0644 \u0627\u0644\u062F\u0648\u064A\u0631",
      phone: "0933101044",
      pickup: "\u062F\u0648\u064A\u0631 \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F",
      dropoff: "\u0643\u0631\u0627\u062C \u062C\u062F\u064A\u062F",
      items: "\u0642\u0637\u0639 \u063A\u064A\u0627\u0631 \u0645\u0646 \u0645\u062D\u0644 \u0627\u0644\u0643\u0631\u0627\u062C",
      fee: 25e3,
      status: "waiting",
      captainId: null,
      registeredAt: ago(2 * minute + 18),
      assignedAt: null,
      closedAt: null,
      cancelReason: null,
      consumeSheet: false,
      bookNumber: null,
      override: null
    }),
    order({
      number: 1045,
      customerName: "\u0639\u0645\u064A\u0644 \u0627\u0644\u0645\u0641\u0631\u0642",
      phone: "0933101045",
      pickup: "\u0645\u0641\u0631\u0642 \u0627\u0644\u062F\u0648\u064A\u0631",
      dropoff: "\u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F",
      fee: 19e3,
      status: "waiting",
      captainId: null,
      registeredAt: ago(45),
      assignedAt: null,
      closedAt: null,
      cancelReason: null,
      consumeSheet: false,
      bookNumber: null,
      override: null
    }),
    order({
      number: 1033,
      customerName: "\u0639\u0645\u064A\u0644 \u0627\u0644\u0628\u0648\u0631\u062A\u0648",
      phone: "0933101033",
      pickup: "\u0627\u0644\u0628\u0648\u0631\u062A\u0648",
      dropoff: "\u0627\u0644\u062D\u0645\u0631\u0627\u062A",
      fee: 21e3,
      status: "assigned",
      captainId: "mazzeh",
      registeredAt: ago(50 * minute),
      assignedAt: ago(20 * minute),
      closedAt: null,
      cancelReason: null,
      consumeSheet: false,
      bookNumber: null,
      override: null
    }),
    order({
      number: 1031,
      customerName: "\u0639\u0645\u064A\u0644 \u0627\u0644\u0633\u0648\u0642",
      phone: "0933101031",
      pickup: "\u0633\u0648\u0642 \u0628\u0633\u0627\u0645 \u062D\u0645\u0634\u0648",
      dropoff: "\u0627\u0644\u0643\u0631\u0627\u062C \u0627\u0644\u0642\u062F\u064A\u0645",
      fee: 15500,
      status: "assigned",
      captainId: "bab-touma",
      registeredAt: ago(40 * minute),
      assignedAt: ago(12 * minute),
      closedAt: null,
      cancelReason: null,
      consumeSheet: false,
      bookNumber: null,
      override: null
    }),
    order({
      number: 1034,
      customerName: "\u0639\u0645\u064A\u0644 \u0637\u0631\u0637\u0648\u0633",
      phone: "0933101034",
      pickup: "\u0637\u0631\u0637\u0648\u0633",
      dropoff: "\u0643\u0648\u0631\u0646\u064A\u0634",
      fee: 24e3,
      status: "assigned",
      captainId: "shaalan",
      registeredAt: ago(35 * minute),
      assignedAt: ago(6 * minute),
      closedAt: null,
      cancelReason: null,
      consumeSheet: false,
      bookNumber: null,
      override: null
    }),
    order({
      number: 1022,
      customerName: "\u0639\u0645\u064A\u0644 \u0627\u0644\u0643\u0648\u0631\u0646\u064A\u0634",
      phone: "0933101022",
      pickup: "\u0643\u0648\u0631\u0646\u064A\u0634",
      dropoff: "\u062F\u0648\u064A\u0631 \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F",
      fee: 2e4,
      status: "completed",
      captainId: "mazzeh",
      registeredAt: ago(3 * 60 * minute),
      assignedAt: ago(170 * minute),
      closedAt: ago(140 * minute),
      cancelReason: null,
      consumeSheet: true,
      bookNumber: "12",
      override: null
    }),
    order({
      number: 1020,
      customerName: "\u0639\u0645\u064A\u0644 \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F",
      phone: "0933101020",
      pickup: "\u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F",
      dropoff: "\u0627\u0644\u0628\u0648\u0631\u062A\u0648",
      fee: 18e3,
      status: "completed",
      captainId: "bab-touma",
      registeredAt: ago(4 * 60 * minute),
      assignedAt: ago(200 * minute),
      closedAt: ago(160 * minute),
      cancelReason: null,
      consumeSheet: true,
      bookNumber: "9",
      override: null
    }),
    order({
      number: 1019,
      customerName: "\u0639\u0645\u064A\u0644 \u0627\u0644\u062D\u0645\u0631\u0627\u062A",
      phone: "0933101019",
      pickup: "\u0627\u0644\u062D\u0645\u0631\u0627\u062A",
      dropoff: "\u0643\u0631\u0627\u062C \u062C\u062F\u064A\u062F",
      fee: 22e3,
      status: "completed",
      captainId: "bab-touma",
      registeredAt: ago(5 * 60 * minute),
      assignedAt: ago(240 * minute),
      closedAt: ago(210 * minute),
      cancelReason: null,
      consumeSheet: true,
      bookNumber: "9",
      override: null
    }),
    order({
      number: 1016,
      customerName: "\u0639\u0645\u064A\u0644 \u0627\u0644\u0645\u0641\u0631\u0642",
      phone: "0933101016",
      pickup: "\u0645\u0641\u0631\u0642 \u0627\u0644\u062F\u0648\u064A\u0631",
      dropoff: "\u0633\u0648\u0642 \u0628\u0633\u0627\u0645 \u062D\u0645\u0634\u0648",
      fee: 16e3,
      status: "completed",
      captainId: "shaalan",
      registeredAt: ago(6 * 60 * minute),
      assignedAt: ago(300 * minute),
      closedAt: ago(260 * minute),
      cancelReason: null,
      consumeSheet: true,
      bookNumber: "3",
      override: null
    }),
    order({
      number: 1026,
      customerName: "\u0639\u0645\u064A\u0644 \u0627\u0644\u0643\u0631\u0627\u062C \u0627\u0644\u0642\u062F\u064A\u0645",
      phone: "0933101026",
      pickup: "\u0627\u0644\u0643\u0631\u0627\u062C \u0627\u0644\u0642\u062F\u064A\u0645",
      dropoff: "\u0643\u0648\u0631\u0646\u064A\u0634",
      fee: 23e3,
      status: "cancelled",
      captainId: "mazzeh",
      registeredAt: ago(2 * 60 * minute),
      assignedAt: ago(90 * minute),
      closedAt: ago(80 * minute),
      cancelReason: "\u0627\u0644\u0632\u0628\u0648\u0646 \u0623\u0644\u063A\u0649 \u0628\u0639\u062F \u062A\u062D\u0631\u0643 \u0627\u0644\u0643\u0627\u0628\u062A\u0646",
      consumeSheet: true,
      bookNumber: "12",
      override: null
    }),
    order({
      number: 1028,
      customerName: "\u0639\u0645\u064A\u0644 \u0627\u0644\u0628\u0648\u0631\u062A\u0648",
      phone: "0933101028",
      pickup: "\u0627\u0644\u0628\u0648\u0631\u062A\u0648",
      dropoff: "\u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F",
      fee: 17e3,
      status: "cancelled",
      captainId: "shaalan",
      registeredAt: ago(70 * minute),
      assignedAt: ago(30 * minute),
      closedAt: ago(25 * minute),
      cancelReason: "\u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u063A\u064A\u0631 \u0645\u0643\u062A\u0645\u0644 \u0642\u0628\u0644 \u0627\u0644\u0627\u0646\u0637\u0644\u0627\u0642",
      consumeSheet: false,
      bookNumber: null,
      override: null
    }),
    order({
      number: 1012,
      customerName: "\u0639\u0645\u064A\u0644 \u0627\u0644\u0643\u0648\u0631\u0646\u064A\u0634",
      phone: "0933101012",
      pickup: "\u0643\u0648\u0631\u0646\u064A\u0634",
      dropoff: "\u0637\u0631\u0637\u0648\u0633",
      fee: 19e3,
      status: "completed",
      captainId: "mazzeh",
      registeredAt: ago(3 * 24 * 60 * minute),
      assignedAt: ago(3 * 24 * 60 * minute - 20 * minute),
      closedAt: ago(3 * 24 * 60 * minute - 40 * minute),
      cancelReason: null,
      consumeSheet: true,
      bookNumber: "11",
      override: null
    }),
    order({
      number: 1008,
      customerName: "\u0639\u0645\u064A\u0644 \u0627\u0644\u0628\u0648\u0631\u062A\u0648",
      phone: "0933101008",
      pickup: "\u0627\u0644\u0628\u0648\u0631\u062A\u0648",
      dropoff: "\u0627\u0644\u062D\u0645\u0631\u0627\u062A",
      fee: 21e3,
      status: "completed",
      captainId: "mazzeh",
      registeredAt: ago(10 * 24 * 60 * minute),
      assignedAt: ago(10 * 24 * 60 * minute - 15 * minute),
      closedAt: ago(10 * 24 * 60 * minute - 35 * minute),
      cancelReason: null,
      consumeSheet: true,
      bookNumber: "11",
      override: null
    }),
    order({
      number: 1004,
      customerName: "\u0639\u0645\u064A\u0644 \u0627\u0644\u0633\u0648\u0642",
      phone: "0933101004",
      pickup: "\u0633\u0648\u0642 \u0628\u0633\u0627\u0645 \u062D\u0645\u0634\u0648",
      dropoff: "\u0643\u0631\u0627\u062C \u062C\u062F\u064A\u062F",
      fee: 18e3,
      status: "completed",
      captainId: "mazzeh",
      registeredAt: ago(40 * 24 * 60 * minute),
      assignedAt: ago(40 * 24 * 60 * minute - 18 * minute),
      closedAt: ago(40 * 24 * 60 * minute - 42 * minute),
      cancelReason: null,
      consumeSheet: true,
      bookNumber: "11",
      override: null
    }),
    order({
      number: 1010,
      customerName: "\u0639\u0645\u064A\u0644 \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F",
      phone: "0933101010",
      pickup: "\u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F",
      dropoff: "\u0627\u0644\u0643\u0631\u0627\u062C \u0627\u0644\u0642\u062F\u064A\u0645",
      fee: 17e3,
      status: "completed",
      captainId: "bab-touma",
      registeredAt: ago(4 * 24 * 60 * minute),
      assignedAt: ago(4 * 24 * 60 * minute - 12 * minute),
      closedAt: ago(4 * 24 * 60 * minute - 30 * minute),
      cancelReason: null,
      consumeSheet: true,
      bookNumber: "8",
      override: null
    }),
    order({
      number: 1011,
      customerName: "\u0639\u0645\u064A\u0644 \u0627\u0644\u062D\u0645\u0631\u0627\u062A",
      phone: "0933101011",
      pickup: "\u0627\u0644\u062D\u0645\u0631\u0627\u062A",
      dropoff: "\u0645\u0641\u0631\u0642 \u0627\u0644\u062F\u0648\u064A\u0631",
      fee: 16e3,
      status: "completed",
      captainId: "shaalan",
      registeredAt: ago(12 * 24 * 60 * minute),
      assignedAt: ago(12 * 24 * 60 * minute - 10 * minute),
      closedAt: ago(12 * 24 * 60 * minute - 28 * minute),
      cancelReason: null,
      consumeSheet: true,
      bookNumber: "2",
      override: null
    })
  ];
  const lastClosedAt = operatingWindow(now).start - 1;
  const cycleDue = (captainId) => orders.filter((item) => item.status === "completed" && item.captainId === captainId && (item.closedAt ?? 0) > lastClosedAt).reduce((sum, item) => sum + officeShare(item.fee), 0);
  const shaalanDue = cycleDue("shaalan");
  const babToumaDue = cycleDue("bab-touma");
  return {
    version: 8,
    nextNumber: 1046,
    customers: [...IMPORTED_CUSTOMERS, ...customersFromOrders(orders)],
    customerCategories: [],
    payments: [
      ...shaalanDue > 0 ? [{ id: "pay-shaalan-full", captainId: "shaalan", amount: shaalanDue, at: now - 30 * 60 * 1e3 }] : [],
      ...babToumaDue > 1e3 ? [{ id: "pay-bab-partial", captainId: "bab-touma", amount: 1e3, at: now - 20 * 60 * 1e3 }] : []
    ],
    ...EMPTY_CYCLE,
    lastClosedAt,
    ...stampDesk(now),
    captains: [
      {
        id: "mazzeh",
        name: "\u0643\u0627\u0628\u062A\u0646 \u0627\u0644\u0643\u0648\u0631\u0646\u064A\u0634",
        phone: "0944100001",
        active: true,
        bookLimit: BOOK_LIMIT,
        bookNumber: "12",
        openingConsumed: 18,
        previousBooks: [{ number: "11", consumed: BOOK_LIMIT, closedAt: ago(2 * 24 * 60 * minute) }],
        shiftId: "morning"
      },
      {
        id: "bab-touma",
        name: "\u0643\u0627\u0628\u062A\u0646 \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u062F",
        phone: "0944100002",
        active: true,
        bookLimit: BOOK_LIMIT,
        bookNumber: "9",
        openingConsumed: 4,
        previousBooks: [],
        shiftId: "morning"
      },
      {
        id: "shaalan",
        name: "\u0643\u0627\u0628\u062A\u0646 \u0627\u0644\u062D\u0645\u0631\u0627\u062A",
        phone: "0944100003",
        active: true,
        bookLimit: BOOK_LIMIT,
        bookNumber: "3",
        openingConsumed: 0,
        previousBooks: [],
        shiftId: "evening"
      },
      {
        id: "kafr-souseh",
        name: "\u0643\u0627\u0628\u062A\u0646 \u0627\u0644\u0643\u0631\u0627\u062C",
        phone: "0944100004",
        active: true,
        bookLimit: BOOK_LIMIT,
        bookNumber: "21",
        openingConsumed: BOOK_LIMIT,
        previousBooks: [],
        shiftId: "evening"
      },
      {
        id: "malki",
        name: "\u0643\u0627\u0628\u062A\u0646 \u0627\u0644\u062F\u0648\u064A\u0631",
        phone: "0944100005",
        active: false,
        bookLimit: BOOK_LIMIT,
        bookNumber: "7",
        openingConsumed: 40,
        previousBooks: [],
        shiftId: "morning"
      }
    ],
    orders
  };
}
export {
  createCompanySeed,
  createEmptyState,
  createSeed
};
