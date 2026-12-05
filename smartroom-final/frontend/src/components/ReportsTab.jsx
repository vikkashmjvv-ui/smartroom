import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import api, { errMsg } from "../api";
import { useToast } from "./Toast";
import { inr } from "../utils";

const COLORS = ["#2f4bd8", "#f2b84b", "#12805c", "#c8374b", "#7a5bd1", "#2a9bb5", "#8a8f9c", "#d9722b"];

export default function ReportsTab({ room, tick }) {
  const toast = useToast();
  const [r, setR] = useState(null);
  useEffect(() => {
    api.get(`/rooms/${room._id}/reports`).then((x) => setR(x.data)).catch((e) => toast(errMsg(e), "err"));
  }, [room._id, tick]);

  if (!r) return <p className="muted">Loading</p>;
  if (r.total === 0) return <div className="empty"><p>Add some expenses to see charts here.</p></div>;

  const fmt = (v) => inr(v);
  return (
    <>
      <div className="figures">
        <div><small className="muted">Total spent</small><b>{inr(r.total)}</b></div>
        <div><small className="muted">This month</small><b>{inr(r.thisMonth)}</b></div>
        <div><small className="muted">Payments completed</small><b>{r.payments.PAID}</b><small className="muted">{inr(r.payments.paidAmount)} settled</small></div>
        <div><small className="muted">Payments waiting</small><b>{r.payments.PENDING + r.payments.PROCESSING}</b></div>
      </div>

      <div className="charts">
        <section className="chartbox">
          <h3>Spending by month</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={r.monthly}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="month" /><YAxis /><Tooltip formatter={fmt} />
              <Bar dataKey="amount" name="Spent" fill="#2f4bd8" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </section>

        <section className="chartbox">
          <h3>Spending by category</h3>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={r.category} dataKey="amount" nameKey="name" innerRadius={50} outerRadius={90}>
                {r.category.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={fmt} /><Legend />
            </PieChart>
          </ResponsiveContainer>
        </section>

        <section className="chartbox wide">
          <h3>Each member: paid and own share</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={r.member}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" /><YAxis /><Tooltip formatter={fmt} /><Legend />
              <Bar dataKey="paid" name="Paid" fill="#12805c" radius={[6, 6, 0, 0]} />
              <Bar dataKey="share" name="Own share" fill="#f2b84b" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </section>
      </div>
    </>
  );
}
