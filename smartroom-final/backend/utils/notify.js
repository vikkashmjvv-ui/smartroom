exports.notify = (req, roomId, type, message) => {
  const io = req.app.get("io");
  if (!io) return;
  io.to("room:" + roomId).emit("room-update", {
    roomId: String(roomId),
    type,
    message,
    by: String(req.user._id),
  });
};
