const router = require("express").Router({ mergeParams: true });
const mongoose = require("mongoose");
const { z } = require("zod");
const Expense = require("../models/Expense");
const wrap = require("../utils/wrap");
const { computeShares, bad } = require("../utils/split");
const { notify } = require("../utils/notify");
const { CATEGORIES } = require("../utils/constants");

const schema = z.object({
  title: z.string().trim().min(1, "Enter a title").max(100),
  amount: z.coerce.number().positive("Amount must be greater than 0").max(10000000),
  category: z.enum(CATEGORIES),
  date: z.coerce.date().optional(),
  paidBy: z.string(),
  splitType: z.enum(["equal", "exact", "percentage"]),
  split: z.array(z.object({ user: z.string(), value: z.coerce.number().optional() })).min(1, "Select at least one member"),
  description: z.string().max(300).optional(),
});

function parse(body, room) {
  const b = schema.parse(body);
  const ids = room.members.map((m) => String(m.user));
  if (!ids.includes(b.paidBy)) throw bad("Payer must be a member of this room");
  if (b.split.some((s) => !ids.includes(s.user))) throw bad("Split members must belong to this room");
  const shares = computeShares({ amount: b.amount, splitType: b.splitType, items: b.split });
  return { b, shares };
}

async function findOwned(req) {
  if (!mongoose.isValidObjectId(req.params.expenseId)) throw bad("Invalid expense id");
  const e = await Expense.findOne({ _id: req.params.expenseId, room: req.room._id });
  if (!e) throw bad("Expense not found", 404);
  if (String(e.createdBy) !== String(req.user._id) && req.role !== "admin")
    throw bad("Only the person who added this expense or the room admin can change it", 403);
  return e;
}

router.get("/", wrap(async (req, res) => {
  const list = await Expense.find({ room: req.room._id })
    .sort({ date: -1, createdAt: -1 })
    .populate("paidBy", "name")
    .populate("shares.user", "name")
    .lean();
  res.json(list);
}));

router.post("/", wrap(async (req, res) => {
  const { b, shares } = parse(req.body, req.room);
  const e = await Expense.create({
    room: req.room._id,
    title: b.title,
    amount: b.amount,
    category: b.category,
    date: b.date || new Date(),
    paidBy: b.paidBy,
    splitType: b.splitType,
    shares,
    description: b.description || "",
    createdBy: req.user._id,
  });
  notify(req, req.room._id, "expense", `${req.user.name} added "${b.title}" (₹${b.amount})`);
  res.status(201).json(e);
}));

router.put("/:expenseId", wrap(async (req, res) => {
  const e = await findOwned(req);
  const { b, shares } = parse(req.body, req.room);
  Object.assign(e, {
    title: b.title,
    amount: b.amount,
    category: b.category,
    date: b.date || e.date,
    paidBy: b.paidBy,
    splitType: b.splitType,
    shares,
    description: b.description || "",
  });
  await e.save();
  notify(req, req.room._id, "expense", `${req.user.name} updated "${b.title}"`);
  res.json(e);
}));

router.delete("/:expenseId", wrap(async (req, res) => {
  const e = await findOwned(req);
  await e.deleteOne();
  notify(req, req.room._id, "expense", `${req.user.name} deleted "${e.title}"`);
  res.json({ ok: true });
}));

module.exports = router;
