import { useEffect, useState } from "react";
import api, { errMsg } from "../api";
import { useToast } from "./Toast";
import { inr, fdate } from "../utils";

export default function PaymentsTab({ room, tick }) {
  const toast = useToast();
  const [list, setList] = useState(null);
  useEffect(() => {
    api.get(`/rooms/${room._id}/payments`).then((r) => setList(r.data)).catch((e) => toast(errMsg(e), "err"));
  }, [room._id, tick]);

  if (!list) return <p className="muted">Loading</p>;
  return (
    <>
      <h2 className="sec tight">Payment history</h2>
      {list.length === 0 ? (
        <div className="empty"><p>No payments in this room yet. Use Pay now in Settle up.</p></div>
      ) : (
        <div className="tablewrap">
          <table>
            <thead>
              <tr><th>From</th><th>To</th><th className="r">Amount</th><th>Date</th><th>Status</th><th>Reference</th></tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p._id}>
                  <td>{p.from?.name}</td>
                  <td>{p.to?.name}</td>
                  <td className="r">{inr(p.amount)}</td>
                  <td>{fdate(p.paidAt || p.createdAt)}</td>
                  <td><span className={"chip st-" + p.status}>{p.status}</span></td>
                  <td className="muted">{p.txnRef || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
