const mongoose = require("mongoose");
const Room = require("../models/Room");

module.exports = async (req, res, next) => {
  try {
    const id = req.params.roomId || req.params.id;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: "Invalid room id" });
    const room = await Room.findById(id);
    if (!room) return res.status(404).json({ message: "Room not found" });
    const m = room.members.find((x) => String(x.user) === String(req.user._id));
    if (!m) return res.status(403).json({ message: "You are not a member of this room" });
    req.room = room;
    req.role = m.role;
    next();
  } catch (e) {
    next(e);
  }
};
