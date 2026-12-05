import { useState } from "react";
import api, { errMsg } from "../api";
import Modal from "./Modal";
import { useToast } from "./Toast";
import { inr, me } from "../utils";

function loadRazorpay() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = resolve;
    s.onerror = () => reject(new Error("Could not load Razorpay. Check your internet connection."));
    document.body.appendChild(s);
  });
}

export default function PayModal({ room, s, onClose, onDone }) {
  const toast = useToast();
  const [step, setStep] = useState("confirm"); // confirm | demo | verifying
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [pay, setPay] = useState(null);
  const base = `/rooms/${room._id}/payments`;

  const openRazorpay = (d) => {
    const user = me();
    let handled = false;
    const rz = new window.Razorpay({
      key: d.keyId,
      amount: d.amount,
      currency: d.currency,
      name: "SmartRoom",
      description: `Pay ${s.to.name}`,
      order_id: d.orderId,
      prefill: { name: user.name, email: user.email },
      handler: async (resp) => {
        handled = true;
        setStep("verifying");
        try {
          await api.post(`${base}/${d.payment._id}/verify`, resp);
          toast("Payment verified and recorded", "ok");
          onDone();
        } catch (e) {
          setErr(errMsg(e));
          setStep("confirm");
        }
      },
      modal: {
        ondismiss: () => {
          if (!handled) api.post(`${base}/${d.payment._id}/fail`).catch(() => {});
        },
      },
    });
    rz.on("payment.failed", () => setErr("The payment failed. You can try again."));
    rz.open();
  };

  const start = async () => {
    setBusy(true);
    setErr("");
    try {
      const { data } = await api.post(`${base}/create`, { to: s.to._id, amount: s.amount });
      setPay(data.payment);
      if (data.mode === "demo") setStep("demo");
      else {
        await loadRazorpay();
        openRazorpay(data);
      }
    } catch (e) {
      setErr(e.response ? errMsg(e) : e.message);
    }
    setBusy(false);
  };

  const demoConfirm = async () => {
    setBusy(true);
    setErr("");
    try {
      await api.post(`${base}/${pay._id}/demo-confirm`);
      toast("Demo payment recorded", "ok");
      onDone();
    } catch (e) {
      setErr(errMsg(e));
    }
    setBusy(false);
  };

  const cancel = async () => {
    if (pay) await api.post(`${base}/${pay._id}/fail`).catch(() => {});
    onClose();
  };

  return (
    <Modal title="Pay now" onClose={step === "demo" ? cancel : onClose}>
      <div className="stack">
        <div className="paybox">
          <small className="muted">You are paying</small>
          <b>{s.to.name}</b>
          <strong>{inr(s.amount)}</strong>
          <small className="muted">Room {room.number}, {room.name}</small>
        </div>

        {step === "confirm" && (
          <>
            <p className="muted small">The payment is marked as paid only after the server confirms it.</p>
            {err && <div className="err">{err}</div>}
            <button className="btn" onClick={start} disabled={busy}>{busy ? "Starting payment" : `Confirm and pay ${inr(s.amount)}`}</button>
          </>
        )}

        {step === "demo" && (
          <>
            <div className="note">Demo mode: this does not move real money. Use it to test the full flow.</div>
            {err && <div className="err">{err}</div>}
            <button className="btn" onClick={demoConfirm} disabled={busy}>{busy ? "Recording" : "Complete demo payment"}</button>
            <button className="btn ghost" onClick={cancel}>Cancel</button>
          </>
        )}

        {step === "verifying" && <p className="muted">Verifying your payment with the server. Please wait.</p>}
      </div>
    </Modal>
  );
}
