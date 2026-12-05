const router = require("express").Router();
const crypto = require("crypto");
const { z } = require("zod");
const Room = require("../models/Room");
const protect = require("../middleware/auth");
const memberOnly = require("../middleware/room");
const wrap = require("../utils/wrap");
const { roomBalances } = require("../utils/balance");
const { notify } = require("../utils/notify");
const { bad } = require("../utils/split");

router.use(protect);

router.use("/:roomId/expenses", memberOnly, require("./expenses"));
router.use("/:roomId/balances", memberOnly, require("./balances"));
router.use("/:roomId/payments", memberOnly, require("./payments"));
router.use("/:roomId/reports", memberOnly, require("./reports"));

const createSchema = z.object({
  name: z.string().trim().min(2, "Room name must be at least 2 characters").max(60),
  number: z.string().trim().min(1, "Enter a room number").max(20),
  description: z.string().trim().max(200).optional(),
});

router.post("/", wrap(async (req, res) => {
  const b = createSchema.parse(req.body);
  let code;
  do {
    code = crypto.randomBytes(3).toString("hex").toUpperCase();
  } while (await Room.exists({ code }));
  const room = await Room.create({
    name: b.name,
    number: b.number,
    description: b.description || "",
    code,
    createdBy: req.user._id,
    members: [{ user: req.user._id, role: "admin" }],
  });
  res.status(201).json({ _id: room._id });
}));

router.post("/join", wrap(async (req, res) => {
  const { code } = z.object({ code: z.string().trim().min(4, "Enter the invitation code").max(12) }).parse(req.body);
  const room = await Room.findOne({ code: code.toUpperCase() });
  if (!room) return res.status(404).json({ message: "Invalid invitation code" });
  const already = room.members.some((m) => String(m.user) === String(req.user._id));
  if (!already) {
    room.members.push({ user: req.user._id, role: "member" });
    await room.save();
    notify(req, room._id, "member", `${req.user.name} joined the room`);
  }
  res.json({ _id: room._id, already });
}));

router.get("/:id", memberOnly, wrap(async (req, res) => {
  await req.room.populate("members.user", "name email");
  const r = req.room.toObject();
  r.myRole = req.role;
  res.json(r);
}));

router.delete("/:id/members/:userId", memberOnly, wrap(async (req, res) => {
  if (req.role !== "admin") throw bad("Only the room admin can remove members", 403);
  const uid = req.params.userId;
  if (uid === String(req.user._id)) throw bad("You cannot remove yourself");
  const idx = req.room.members.findIndex((m) => String(m.user) === uid);
  if (idx < 0) throw bad("Member not found", 404);
  const { rows } = await roomBalances(req.room);
  const row = rows.find((r) => r.user === uid);
  if (row && Math.round(row.net * 100) !== 0) throw bad("This member still has an unsettled balance");
  req.room.members.splice(idx, 1);
  await req.room.save();
  notify(req, req.room._id, "member", "A member was removed from the room");
  res.json({ ok: true });
}));

module.exports = router;
