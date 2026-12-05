const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
  {
    room: { type: mongoose.Schema.Types.ObjectId, ref: "Room", required: true, index: true },
    from: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    amount: { type: Number, required: true, min: 0.01 },
    gateway: { type: String, enum: ["demo", "razorpay"], required: true },
    status: { type: String, enum: ["PENDING", "PROCESSING", "PAID", "FAILED"], default: "PENDING" },
    orderId: { type: String },
    gatewayPaymentId: { type: String, unique: true, sparse: true },
    txnRef: { type: String, default: "" },
    paidAt: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Payment", paymentSchema);
