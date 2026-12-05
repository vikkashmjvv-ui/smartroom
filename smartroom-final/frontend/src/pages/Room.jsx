import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api, { errMsg } from "../api";
import { getSocket } from "../socket";
import { useToast } from "../components/Toast";
import ExpensesTab from "../components/ExpensesTab";
import SettleTab from "../components/SettleTab";
import PaymentsTab from "../components/PaymentsTab";
import ReportsTab from "../components/ReportsTab";
import MembersTab from "../components/MembersTab";

const TABS = [
  ["expenses", "Expenses"],
  ["settle", "Settle up"],
  ["payments", "Payments"],
  ["reports", "Reports"],
  ["members", "Members"],
];

export default function Room() {
  const { id } = useParams();
  const toast = useToast();
  const [room, setRoom] = useState(null);
  const [tab, setTab] = useState("expenses");
  const [tick, setTick] = useState(0);
  const [err, setErr] = useState("");

  useEffect(() => {
    setErr("");
    api.get(`/rooms/${id}`).then((r) => setRoom(r.data)).catch((e) => setErr(errMsg(e)));
  }, [id, tick]);

  useEffect(() => {
    const s = getSocket();
    const join = () => s.emit("join-room", id);
    join();
    s.on("connect", join);
    const onUpdate = (p) => {
      if (p.roomId !== id) return;
      toast(p.message, "info");
      setTick((t) => t + 1);
    };
    s.on("room-update", onUpdate);
    return () => {
      s.off("connect", join);
      s.off("room-update", onUpdate);
      s.emit("leave-room", id);
    };
  }, [id, toast]);

  if (err) return (<><Link to="/dashboard" className="back">Back to dashboard</Link><div className="err">{err}</div></>);
  if (!room) return <p className="muted">Loading room</p>;

  const refresh = () => setTick((t) => t + 1);

  return (
    <>
      <Link to="/dashboard" className="back">All rooms</Link>
      <section className="roomhead">
        <div className="keytag inline" aria-hidden="true"><span className="hole" /><b>{room.number}</b></div>
        <div>
          <h1>{room.name}</h1>
          <p className="muted">{room.description || `${room.members.length} members`}</p>
        </div>
        <button className="btn ghost sm" onClick={() => { navigator.clipboard?.writeText(room.code); toast("Invitation code copied: " + room.code, "ok"); }}>
          Invite code {room.code}
        </button>
      </section>

      <nav className="tabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{label}</button>
        ))}
      </nav>

      {tab === "expenses" && <ExpensesTab room={room} tick={tick} />}
      {tab === "settle" && <SettleTab room={room} tick={tick} />}
      {tab === "payments" && <PaymentsTab room={room} tick={tick} />}
      {tab === "reports" && <ReportsTab room={room} tick={tick} />}
      {tab === "members" && <MembersTab room={room} onChanged={refresh} />}
    </>
  );
}
