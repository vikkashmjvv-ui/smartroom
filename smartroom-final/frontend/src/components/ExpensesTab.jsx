import { useEffect, useState } from "react";
import api, { errMsg } from "../api";
import { useToast } from "./Toast";
import ExpenseForm from "./ExpenseForm";
import { inr, fdate, me } from "../utils";

export default function ExpensesTab({ room, tick }) {
  const toast = useToast();
  const user = me();
  const [list, setList] = useState(null);
  const [form, setForm] = useState(null); // null closed, {} new, expense edit

  const load = () =>
    api.get(`/rooms/${room._id}/expenses`).then((r) => setList(r.data)).catch((e) => toast(errMsg(e), "err"));

  useEffect(() => { load(); }, [room._id, tick]);

  const remove = async (e) => {
    if (!window.confirm(`Delete "${e.title}"?`)) return;
    try {
      await api.delete(`/rooms/${room._id}/expenses/${e._id}`);
      toast("Expense deleted", "ok");
      load();
    } catch (x) {
      toast(errMsg(x), "err");
    }
  };

  return (
    <>
      <div className="row between">
        <h2 className="sec tight">Expenses</h2>
        <button className="btn" onClick={() => setForm({})}>Add expense</button>
      </div>

      {!list ? <p className="muted">Loading</p> : list.length === 0 ? (
        <div className="empty"><p>No expenses yet. Add the first one when someone pays for the room.</p></div>
      ) : (
        <ul className="ledger">
          {list.map((e) => {
            const can = e.createdBy === user.id || room.myRole === "admin";
            return (
              <li key={e._id}>
                <div className="l-main">
                  <b>{e.title}</b>
                  <small className="muted">{e.category} on {fdate(e.date)}, paid by {e.paidBy?.name || "a former member"}</small>
                  <div className="shares">
                    {e.shares.map((s) => (
                      <span key={s.user?._id} className="pill">{s.user?.name || "Former member"} {inr(s.amount)}</span>
                    ))}
                  </div>
                </div>
                <div className="l-side">
                  <strong>{inr(e.amount)}</strong>
                  <small className="muted">{e.splitType} split</small>
                  {can && (
                    <div className="row gap">
                      <button className="link" onClick={() => setForm(e)}>Edit</button>
                      <button className="link danger" onClick={() => remove(e)}>Delete</button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {form && <ExpenseForm room={room} expense={form._id ? form : null} onClose={() => setForm(null)} onSaved={() => { setForm(null); load(); }} />}
    </>
  );
}
