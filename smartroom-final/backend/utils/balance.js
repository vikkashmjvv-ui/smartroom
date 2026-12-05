const Expense = require("../models/Expense");
const Payment = require("../models/Payment");

const P = (n) => Math.round(Number(n) * 100);

// Pure calculation (easy to test)
function calculate(memberIds, expenses, payments) {
  const m = {};
  const g = (id) => m[id] || (m[id] = { paid: 0, share: 0, sent: 0, received: 0 });
  memberIds.forEach((id) => g(id));

  for (const e of expenses) {
    g(String(e.paidBy)).paid += P(e.amount);
    for (const s of e.shares) g(String(s.user)).share += P(s.amount);
  }
  for (const p of payments) {
    g(String(p.from)).sent += P(p.amount);
    g(String(p.to)).received += P(p.amount);
  }

  const rows = Object.entries(m)
    .map(([user, v]) => {
      const net = v.paid - v.share + v.sent - v.received; // + receive, - owe
      return {
        user,
        paid: v.paid / 100,
        share: v.share / 100,
        sent: v.sent / 100,
        received: v.received / 100,
        net: net / 100,
        status: net > 0 ? "receive" : net < 0 ? "owe" : "settled",
      };
    })
    .filter((r) => memberIds.includes(r.user) || r.net !== 0);

  // Optimized settlement plan (fewest transactions, greedy)
  const cr = rows.filter((r) => P(r.net) > 0).map((r) => ({ user: r.user, amt: P(r.net) })).sort((a, b) => b.amt - a.amt);
  const db = rows.filter((r) => P(r.net) < 0).map((r) => ({ user: r.user, amt: -P(r.net) })).sort((a, b) => b.amt - a.amt);
  const settlements = [];
  let i = 0, j = 0;
  while (i < db.length && j < cr.length) {
    const x = Math.min(db[i].amt, cr[j].amt);
    settlements.push({ from: db[i].user, to: cr[j].user, amount: x / 100 });
    db[i].amt -= x;
    cr[j].amt -= x;
    if (db[i].amt === 0) i++;
    if (cr[j].amt === 0) j++;
  }
  return { rows, settlements };
}

async function roomBalances(room) {
  const ids = room.members.map((m) => String((m.user && m.user._id) || m.user));
  const [expenses, payments] = await Promise.all([
    Expense.find({ room: room._id }).lean(),
    Payment.find({ room: room._id, status: "PAID" }).lean(),
  ]);
  return calculate(ids, expenses, payments);
}

module.exports = { calculate, roomBalances };
