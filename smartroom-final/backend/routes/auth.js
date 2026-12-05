const router = require("express").Router();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { z } = require("zod");
const User = require("../models/User");
const protect = require("../middleware/auth");
const wrap = require("../utils/wrap");

const makeToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "7d" });
const out = (u) => ({ id: u._id, name: u.name, email: u.email });

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(6, "Password must be at least 6 characters").max(100),
});
const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});

router.post("/register", wrap(async (req, res) => {
  const b = registerSchema.parse(req.body);
  if (await User.exists({ email: b.email })) return res.status(400).json({ message: "Email already registered" });
  const user = await User.create({ name: b.name, email: b.email, password: await bcrypt.hash(b.password, 10) });
  res.status(201).json({ token: makeToken(user._id), user: out(user) });
}));

router.post("/login", wrap(async (req, res) => {
  const b = loginSchema.parse(req.body);
  const user = await User.findOne({ email: b.email });
  if (!user || !(await bcrypt.compare(b.password, user.password)))
    return res.status(400).json({ message: "Invalid email or password" });
  res.json({ token: makeToken(user._id), user: out(user) });
}));

router.get("/me", protect, (req, res) => res.json(out(req.user)));

module.exports = router;
