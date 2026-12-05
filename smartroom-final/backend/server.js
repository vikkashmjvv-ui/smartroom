require("dns").setServers(["8.8.8.8", "8.8.4.4"]);
require("dotenv").config();

const http = require("http");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");
const Room = require("./models/Room");

if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
  console.log("Missing MONGO_URI or JWT_SECRET in .env");
  process.exit(1);
}

const app = express();
const server = http.createServer(app);
const origin = (process.env.CLIENT_URL || "http://localhost:5173").split(",").map((s) => s.trim());
const io = new Server(server, { cors: { origin } });
app.set("io", io);

app.use(helmet());
app.use(cors({ origin }));
app.use(express.json({ limit: "100kb" }));
app.use("/api", rateLimit({ windowMs: 15 * 60 * 1000, max: 1000, standardHeaders: true, legacyHeaders: false }));
app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, max: 100, standardHeaders: true, legacyHeaders: false }));

app.get("/", (req, res) => res.send("SmartRoom API running"));
app.use("/api/auth", require("./routes/auth"));
app.use("/api/dashboard", require("./routes/dashboard"));
app.use("/api/rooms", require("./routes/rooms"));

app.use((req, res) => res.status(404).json({ message: "Route not found" }));

app.use((err, req, res, next) => {
  if (err.name === "ZodError") {
    const i = err.issues[0];
    return res.status(400).json({ message: `${i.path.join(".") || "input"}: ${i.message}` });
  }
  if (err.code === 11000) return res.status(400).json({ message: "Duplicate value" });
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ message: status === 500 ? "Something went wrong on the server" : err.message });
});

io.use((socket, next) => {
  try {
    const p = jwt.verify(socket.handshake.auth?.token, process.env.JWT_SECRET);
    socket.userId = p.id;
    next();
  } catch {
    next(new Error("unauthorized"));
  }
});

io.on("connection", (socket) => {
  socket.on("join-room", async (roomId) => {
    try {
      const ok = await Room.exists({ _id: roomId, "members.user": socket.userId });
      if (ok) socket.join("room:" + roomId);
    } catch {}
  });
  socket.on("leave-room", (roomId) => socket.leave("room:" + roomId));
});

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB connected");
    const port = process.env.PORT || 5000;
    server.listen(port, () => console.log("Server running on port " + port));
  })
  .catch((err) => {
    console.log("DB error:", err.message);
    process.exit(1);
  });
