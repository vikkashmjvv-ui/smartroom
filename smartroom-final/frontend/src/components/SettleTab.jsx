import { useEffect, useState } from "react";
import api, { errMsg } from "../api";
import { useToast } from "./Toast";
import PayModal from "./PayModal";
import { inr } from "../utils";

export default function SettleTab({ room, tick }) {
  const toast = useToast();
  const [d, setD] = useState(null);
  const [pay, setPay] = useState(null);

  const load = () =>
    api.get(`/rooms/${room._id}/balances`).then((r) => setD(r.data)).catch((e) => toast(errMsg(e), "err"));
  useEffect(() => { load(); }, [room._id, tick]);

  if (!d) return <p className="muted">Loading</p>;

  const label = (b) => {
    const mine = b.user._id === d.me;
    if (b.status === "owe") return <span className="chip owe">{mine ? "You owe" : "Owes"} {inr(-b.net)}</span>;
    if (b.status === "receive") return <span className="chip receive">{mine ? "You will receive" : "Gets"} {inr(b.net)}</span>;
    return <span className="chip settled">Settled</span>;
  };

  return (
    <>
      {d.mode === "demo" && (
        <div className="note">Demo payment mode: Pay now records the payment in the app, but no real money moves.</div>
      )}

      <h2 className="sec tight">Who pays whom</h2>
      {d.settlements.length === 0 ? (
        <div className="empty"><p>Everyone is settled in this room.</p></div>
      ) : (
        <ul className="ledger">
          {d.settlements.map((s, i) => (
            <li key={i}>
              <div className="l-main">
                <b>{s.from._id === d.me ? "You" : s.from.name} pay{s.from._id === d.me ? "" : "s"} {s.to._id === d.me ? "you" : s.to.name}</b>
                <small className="muted">Fewest payments plan for this room</small>
              </div>
              <div className="l-side">
                <strong>{inr(s.amount)}</strong>
                {s.from._id === d.me ? (
                  <button className="btn sm" onClick={() => setPay(s)}>Pay now</button>
                ) : (
                  <small className="muted">Waiting for {s.from.name}</small>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2 className="sec">Balance of each member</h2>
      <div className="tablewrap">
        <table>
          <thead>
            <tr><th>Member</th><th className="r">Paid</th><th className="r">Own share</th><th className="r">Settled so far</th><th>Status</th></tr>
          </thead>
          <tbody>
            {d.balances.map((b) => (
              <tr key={b.user._id}>
                <td>{b.user.name}{b.user._id === d.me && " (you)"}</td>
                <td className="r">{inr(b.paid)}</td>
                <td className="r">{inr(b.share)}</td>
                <td className="r">{inr(b.sent - b.received)}</td>
                <td>{label(b)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pay && (
        <PayModal
          room={room}
          s={pay}
          onClose={() => { setPay(null); load(); }}
          onDone={() => { setPay(null); load(); }}
        />
      )}
    </>
  );
}
