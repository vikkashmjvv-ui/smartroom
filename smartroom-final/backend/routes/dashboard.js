const router = require("express").Router();
const Room = require("../models/Room");
const Expense = require("../models/Expense");
const Payment = require("../models/Payment");
const protect = require("../middleware/auth");
const wrap = require("../utils/wrap");
const { roomBalances } = require("../utils/balance");

const r2 = (n) => Math.round(n * 100) / 100;

router.get("/", protect, wrap(async (req, res) => {
  const uid = String(req.user._id);
  const rooms = await Room.find({ "members.user": req.user._id }).sort({ createdAt: -1 });

  let toPay = 0, toReceive = 0, pending = 0, created = 0;
  const list = [];
  for (const r of rooms) {
    const { rows, settlements } = await roomBalances(r);
    const mine = rows.find((x) => x.user === uid);
    const net = mine ? mine.net : 0;
    if (net < 0) toPay += -net;
    else toReceive += net;
    pending += settlements.filter((s) => s.from === uid).length;
    const mem = r.members.find((m) => String(m.user) === uid);
    if (String(r.createdBy) === uid) created++;
    list.push({
      _id: r._id,
      name: r.name,
      number: r.number,
      description: r.description,
      code: r.code,
      role: mem.role,
      memberCount: r.members.length,
      net: r2(net),
    });
  }

  const ids = rooms.map((r) => r._id);
  const roomName = {};
  rooms.forEach((r) => (roomName[String(r._id)] = `${r.name} (${r.number})`));
  const [exps, pays] = await Promise.all([
    Expense.find({ room: { $in: ids } }).sort({ createdAt: -1 }).limit(8).populate("paidBy", "name").lean(),
    Payment.find({ room: { $in: ids }, status: "PAID" }).sort({ updatedAt: -1 }).limit(8).populate("from", "name").populate("to", "name").lean(),
  ]);
  const activity = [
    ...exps.map((e) => ({
      type: "expense",
      text: `${e.paidBy?.name || "Someone"} paid ₹${e.amount} for ${e.title}`,
      room: roomName[String(e.room)],
      date: e.createdAt,
    })),
    ...pays.map((p) => ({
      type: "payment",
      text: `${p.from?.name || "Someone"} paid ${p.to?.name || "someone"} ₹${p.amount}`,
      room: roomName[String(p.room)],
      date: p.updatedAt,
    })),
  ]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 10);

  res.json({
    stats: {
      totalRooms: rooms.length,
      created,
      joined: rooms.length - created,
      toPay: r2(toPay),
      toReceive: r2(toReceive),
      pending,
    },
    rooms: list,
    activity,
  });
}));

module.exports = router;
