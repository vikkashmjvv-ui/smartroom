import { useState } from "react";
import api, { errMsg } from "../api";
import Modal from "./Modal";
import { useToast } from "./Toast";
import { CATEGORIES, inr, me } from "../utils";

const TYPES = [["equal", "Equal"], ["exact", "Exact amount"], ["percentage", "Percentage"]];

export default function ExpenseForm({ room, expense, onClose, onSaved }) {
  const toast = useToast();
  const members = room.members.map((m) => ({ id: m.user._id, name: m.user.name }));

  const [title, setTitle] = useState(expense?.title || "");
  const [amount, setAmount] = useState(expense ? String(expense.amount) : "");
  const [category, setCategory] = useState(expense?.category || CATEGORIES[0]);
  const [date, setDate] = useState(expense ? expense.date.slice(0, 10) : new Date().toISOString().slice(0, 10));
  const [paidBy, setPaidBy] = useState(expense?.paidBy?._id || me().id);
  const [splitType, setSplitType] = useState(expense?.splitType || "equal");
  const [description, setDescription] = useState(expense?.description || "");
  const [sel, setSel] = useState(() => {
    const o = {};
    members.forEach((m) => (o[m.id] = { on: !expense, value: "" }));
    expense?.shares.forEach((s) => (o[s.user._id] = { on: true, value: s.value != null ? String(s.value) : "" }));
    return o;
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const chosen = members.filter((m) => sel[m.id]?.on);
  const total = Number(amount) || 0;
  const sum = chosen.reduce((a, m) => a + (Number(sel[m.id].value) || 0), 0);

  const setVal = (id, v) => setSel({ ...sel, [id]: { ...sel[id], value: v } });
  const toggle = (id) => setSel({ ...sel, [id]: { ...sel[id], on: !sel[id].on } });

  const fillEven = () => {
    const n = chosen.length;
    if (!n) return;
    const next = { ...sel };
    chosen.forEach((m, i) => {
      let v;
      if (splitType === "exact") {
        const p = Math.round(total * 100);
        v = (Math.floor(p / n) + (i < p - Math.floor(p / n) * n ? 1 : 0)) / 100;
      } else {
        const base = Math.floor(10000 / n) / 100;
        v = i === n - 1 ? Math.round((100 - base * (n - 1)) * 100) / 100 : base;
      }
      next[m.id] = { ...next[m.id], value: String(v) };
    });
    setSel(next);
  };

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    if (!(total > 0)) return setErr("Enter an amount greater than 0");
    if (!chosen.length) return setErr("Select at least one member to split with");
    if (splitType === "exact" && Math.round(sum * 100) !== Math.round(total * 100))
      return setErr(`Shares add up to ${inr(sum)} but the total is ${inr(total)}`);
    if (splitType === "percentage" && Math.abs(sum - 100) > 0.001)
      return setErr(`Percentages add up to ${Math.round(sum * 100) / 100}%, they must add up to 100%`);

    const body = {
      title, amount: total, category, date, paidBy, splitType, description,
      split: chosen.map((m) => ({ user: m.id, value: splitType === "equal" ? undefined : Number(sel[m.id].value || 0) })),
    };
    setBusy(true);
    try {
      if (expense) await api.put(`/rooms/${room._id}/expenses/${expense._id}`, body);
      else await api.post(`/rooms/${room._id}/expenses`, body);
      toast(expense ? "Expense updated" : "Expense added", "ok");
      onSaved();
    } catch (x) {
      setErr(errMsg(x));
    }
    setBusy(false);
  };

  const equalShare = chosen.length ? total / chosen.length : 0;

  return (
    <Modal title={expense ? "Edit expense" : "Add expense"} onClose={onClose} wide>
      <form onSubmit={submit} className="stack">
        <div className="grid2">
          <label>Title<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Groceries" required /></label>
          <label>Amount in ₹<input type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required /></label>
          <label>Category
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
          <label>Paid by
            <select value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
              {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </label>
          <label>Note (optional)<input value={description} onChange={(e) => setDescription(e.target.value)} /></label>
        </div>

        <div className="seg" role="radiogroup" aria-label="Split type">
          {TYPES.map(([k, l]) => (
            <button type="button" key={k} className={splitType === k ? "on" : ""} onClick={() => setSplitType(k)}>{l}</button>
          ))}
        </div>

        <div className="splitbox">
          <div className="row between">
            <b>Split between</b>
            {splitType !== "equal" && <button type="button" className="link" onClick={fillEven}>Fill evenly</button>}
          </div>
          {members.map((m) => (
            <div key={m.id} className="splitrow">
              <label className="check">
                <input type="checkbox" checked={!!sel[m.id]?.on} onChange={() => toggle(m.id)} />
                {m.name}
              </label>
              {sel[m.id]?.on && splitType === "equal" && <span className="muted">{inr(equalShare)}</span>}
              {sel[m.id]?.on && splitType !== "equal" && (
                <span className="valbox">
                  <input type="number" min="0" step="0.01" value={sel[m.id].value} onChange={(e) => setVal(m.id, e.target.value)} aria-label={`${m.name} share`} />
                  <i>{splitType === "percentage" ? "%" : "₹"}</i>
                </span>
              )}
            </div>
          ))}
          {splitType === "exact" && (
            <p className={"small " + (Math.round(sum * 100) === Math.round(total * 100) ? "okc" : "errc")}>
              {inr(sum)} of {inr(total)} assigned
            </p>
          )}
          {splitType === "percentage" && (
            <p className={"small " + (Math.abs(sum - 100) < 0.001 ? "okc" : "errc")}>{Math.round(sum * 100) / 100}% of 100% assigned</p>
          )}
        </div>

        {err && <div className="err" role="alert">{err}</div>}
        <button className="btn" disabled={busy}>{busy ? "Saving" : expense ? "Save changes" : "Add expense"}</button>
      </form>
    </Modal>
  );
}
