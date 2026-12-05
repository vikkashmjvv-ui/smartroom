const router = require("express").Router({ mergeParams: true });
const crypto = require("crypto");
const mongoose = require("mongoose");
const { z } = require("zod");
const Payment = require("../models/Payment");
const wrap = require("../utils/wrap");
const { roomBalances } = require("../utils/balance");
const { notify } = require("../utils/notify");
const { bad } = require("../utils/split");

const mode = () =>
  process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET && process.env.PAYMENT_MODE !== "demo"
    ? "razorpay"
    : "demo";

// Payer must really owe this much, and receiver must really be owed this much
async function check(room, from, to, amount) {
  const { rows } = await roomBalances(room);
  const f = rows.find((r) => r.user === String(from));
  const t = rows.find((r) => r.user === String(to));
  const a = Math.round(amount * 100);
  if (!f || Math.round(f.net * 100) > -a) throw bad("You do not owe this amount in this room");
  if (!t || Math.round(t.net * 100) < a) throw bad("The receiver is not owed this amount");
}

async function own(req) {
  if (!mongoose.isValidObjectId(req.params.paymentId)) throw bad("Invalid payment id");
  const p = await Payment.findOne({ _id: req.params.paymentId, room: req.room._id, from: req.user._id });
  if (!p) throw bad("Payment not found", 404);
  return p;
}

const OPEN = ["PENDING", "PROCESSING"];

router.get("/", wrap(async (req, res) => {
  const list = await Payment.find({ room: req.room._id })
    .sort({ createdAt: -1 })
    .populate("from", "name")
    .populate("to", "name")
    .lean();
  res.json(list);
}));

router.post("/create", wrap(async (req, res) => {
  const b = z.object({ to: z.string(), amount: z.coerce.number().positive() }).parse(req.body);
  const toIsMember = req.room.members.some((m) => String(m.user) === b.to);
  if (!toIsMember) throw bad("Receiver must be a member of this room");
  if (b.to === String(req.user._id)) throw bad("You cannot pay yourself");
  const amount = Math.round(b.amount * 100) / 100;
  await check(req.room, req.user._id, b.to, amount);

  const m = mode();
  const pay = await Payment.create({
    room: req.room._id,
    from: req.user._id,
    to: b.to,
    amount,
    gateway: m,
    status: "PENDING",
  });
  if (m === "demo") return res.status(201).json({ mode: "demo", payment: pay });

  const id = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  let order;
  try {
    const r = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Basic " + Buffer.from(`${id}:${secret}`).toString("base64"),
      },
      body: JSON.stringify({
        amount: Math.round(amount * 100),
        currency: "INR",
        receipt: String(pay._id),
        notes: { paymentId: String(pay._id), roomId: String(req.room._id) },
      }),
    });
    order = await r.json();
    if (!r.ok) throw new Error(order?.error?.description || "Razorpay order failed");
  } catch (e) {
    pay.status = "FAILED";
    await pay.save();
    throw bad("Could not start the payment: " + e.message);
  }
  pay.orderId = order.id;
  pay.status = "PROCESSING";
  await pay.save();
  res.status(201).json({ mode: "razorpay", payment: pay, keyId: id, orderId: order.id, amount: order.amount, currency: order.currency });
}));

// DEMO MODE ONLY: no real money moves
router.post("/:paymentId/demo-confirm", wrap(async (req, res) => {
  if (mode() !== "demo") throw bad("Demo payments are turned off");
  const pay = await own(req);
  if (pay.gateway !== "demo") throw bad("This is not a demo payment");
  if (pay.status === "PAID") return res.json(pay);
  if (!OPEN.includes(pay.status)) throw bad(`This payment is already ${pay.status}`);
  await check(req.room, pay.from, pay.to, pay.amount);

  const upd = await Payment.findOneAndUpdate(
    { _id: pay._id, status: { $in: OPEN } },
    { status: "PAID", txnRef: "DEMO-" + Date.now().toString(36).toUpperCase(), paidAt: new Date() },
    { new: true }
  );
  if (!upd) return res.json(await Payment.findById(pay._id));
  notify(req, req.room._id, "payment", `${req.user.name} paid ₹${pay.amount} (demo)`);
  res.json(upd);
}));

// RAZORPAY: backend verifies the signature. Frontend success alone never marks PAID.
router.post("/:paymentId/verify", wrap(async (req, res) => {
  const b = z.object({
    razorpay_order_id: z.string(),
    razorpay_payment_id: z.string(),
    razorpay_signature: z.string(),
  }).parse(req.body);

  const pay = await own(req);
  if (pay.gateway !== "razorpay") throw bad("This is not a Razorpay payment");
  if (pay.status === "PAID") return res.json(pay);
  if (!OPEN.includes(pay.status)) throw bad(`This payment is already ${pay.status}`);
  if (!pay.orderId || pay.orderId !== b.razorpay_order_id) throw bad("Order does not match this payment");

  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${pay.orderId}|${b.razorpay_payment_id}`)
    .digest("hex");
  const ok =
    expected.length === b.razorpay_signature.length &&
    crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(b.razorpay_signature));
  if (!ok) {
    await Payment.updateOne({ _id: pay._id, status: { $in: OPEN } }, { status: "FAILED" });
    throw bad("Payment verification failed");
  }

  let upd;
  try {
    upd = await Payment.findOneAndUpdate(
      { _id: pay._id, status: { $in: OPEN } },
      { status: "PAID", gatewayPaymentId: b.razorpay_payment_id, txnRef: b.razorpay_payment_id, paidAt: new Date() },
      { new: true }
    );
  } catch (e) {
    if (e.code === 11000) throw bad("This transaction was already used");
    throw e;
  }
  if (!upd) return res.json(await Payment.findById(pay._id));
  notify(req, req.room._id, "payment", `${req.user.name} paid ₹${pay.amount}`);
  res.json(upd);
}));

router.post("/:paymentId/fail", wrap(async (req, res) => {
  const pay = await own(req);
  if (OPEN.includes(pay.status)) {
    pay.status = "FAILED";
    await pay.save();
  }
  res.json(pay);
}));

module.exports = router;
