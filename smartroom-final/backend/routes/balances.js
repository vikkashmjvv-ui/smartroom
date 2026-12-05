const router = require("express").Router({ mergeParams: true });
const wrap = require("../utils/wrap");
const { roomBalances } = require("../utils/balance");

const mode = () =>
  process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET && process.env.PAYMENT_MODE !== "demo"
    ? "razorpay"
    : "demo";

router.get("/", wrap(async (req, res) => {
  await req.room.populate("members.user", "name");
  const names = {};
  req.room.members.forEach((m) => (names[String(m.user._id)] = m.user.name));
  const who = (id) => ({ _id: id, name: names[id] || "Former member" });

  const { rows, settlements } = await roomBalances(req.room);
  res.json({
    me: String(req.user._id),
    mode: mode(),
    balances: rows.map((r) => ({ ...r, user: who(r.user) })),
    settlements: settlements.map((s) => ({ from: who(s.from), to: who(s.to), amount: s.amount })),
  });
}));

module.exports = router;
