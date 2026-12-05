const router = require("express").Router({ mergeParams: true });
const Expense = require("../models/Expense");
const Payment = require("../models/Payment");
const wrap = require("../utils/wrap");

const r2 = (n) => Math.round(n * 100) / 100;

router.get("/", wrap(async (req, res) => {
  await req.room.populate("members.user", "name");
  const names = {};
  req.room.members.forEach((m) => (names[String(m.user._id)] = m.user.name));

  const [expenses, payments] = await Promise.all([
    Expense.find({ room: req.room._id }).lean(),
    Payment.find({ room: req.room._id }).lean(),
  ]);

  const monthly = {}, category = {}, member = {};
  let total = 0;
  for (const e of expenses) {
    total += e.amount;
    const d = new Date(e.date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    monthly[key] = (monthly[key] || 0) + e.amount;
    category[e.category] = (category[e.category] || 0) + e.amount;
    const pid = String(e.paidBy);
    member[pid] = member[pid] || { paid: 0, share: 0 };
    member[pid].paid += e.amount;
    for (const s of e.shares) {
      const k = String(s.user);
      member[k] = member[k] || { paid: 0, share: 0 };
      member[k].share += s.amount;
    }
  }

  const status = { PENDING: 0, PROCESSING: 0, PAID: 0, FAILED: 0 };
  let paidAmount = 0;
  for (const p of payments) {
    status[p.status]++;
    if (p.status === "PAID") paidAmount += p.amount;
  }

  const thisMonth = new Date();
  const mk = `${thisMonth.getFullYear()}-${String(thisMonth.getMonth() + 1).padStart(2, "0")}`;

  res.json({
    total: r2(total),
    thisMonth: r2(monthly[mk] || 0),
    monthly: Object.keys(monthly).sort().map((k) => ({ month: k, amount: r2(monthly[k]) })),
    category: Object.entries(category).map(([name, v]) => ({ name, amount: r2(v) })).sort((a, b) => b.amount - a.amount),
    member: Object.entries(member).map(([id, v]) => ({ name: names[id] || "Former member", paid: r2(v.paid), share: r2(v.share) })),
    payments: { ...status, paidAmount: r2(paidAmount) },
  });
}));

module.exports = router;
