import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { errMsg } from "../api";
import Modal from "../components/Modal";
import { inr, fdate, me } from "../utils";

function netChip(net) {
  if (net < 0) return <span className="chip owe">You owe {inr(-net)}</span>;
  if (net > 0) return <span className="chip receive">You get {inr(net)}</span>;
  return <span className="chip settled">Settled</span>;
}

export default function Dashboard() {
  const nav = useNavigate();
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const [modal, setModal] = useState("");
  const user = me();

  useEffect(() => {
    api.get("/dashboard").then((r) => setD(r.data)).catch((e) => setErr(errMsg(e)));
  }, []);

  if (err) return <div className="err">{err}</div>;
  if (!d) return <p className="muted">Loading your rooms</p>;

  const { stats, rooms, activity } = d;
  const total = stats.toPay + stats.toReceive;
  const owePct = total ? (stats.toPay / total) * 100 : 0;

  return (
    <>
      <section className="hello">
        <div>
          <h1>Hi {user.name?.split(" ")[0]}</h1>
          <p className="muted">
            {stats.totalRooms === 0
              ? "Create a room for your flat or hostel, or join one with an invitation code."
              : `You are in ${stats.totalRooms} room${stats.totalRooms > 1 ? "s" : ""}: ${stats.created} created by you, ${stats.joined} joined.`}
          </p>
        </div>
        <div className="actions">
          <button className="btn" onClick={() => setModal("create")}>New room</button>
          <button className="btn ghost" onClick={() => setModal("join")}>Join with code</button>
        </div>
      </section>

      <section className="beam-wrap" aria-label="Your balance across all rooms">
        {total === 0 ? (
          <p className="beam-empty">Nothing to settle across your rooms right now.</p>
        ) : (
          <>
            <div className="beam">
              <div className="beam-owe" style={{ width: owePct + "%" }} />
              <div className="beam-get" style={{ width: 100 - owePct + "%" }} />
            </div>
            <div className="beam-legend">
              <div><span className="dot owe" /> You have to pay <b>{inr(stats.toPay)}</b></div>
              <div>You will receive <b>{inr(stats.toReceive)}</b> <span className="dot receive" /></div>
            </div>
          </>
        )}
        <p className="muted small">
          {stats.pending > 0 ? `${stats.pending} payment${stats.pending > 1 ? "s" : ""} waiting for you to pay.` : "No payments waiting for you."}
        </p>
      </section>

      <h2 className="sec">Your rooms</h2>
      {rooms.length === 0 ? (
        <div className="empty">
          <p>No rooms yet.</p>
          <button className="btn" onClick={() => setModal("create")}>Create your first room</button>
        </div>
      ) : (
        <div className="tags">
          {rooms.map((r) => (
            <Link key={r._id} to={`/room/${r._id}`} className="keytag">
              <span className="hole" />
              <b>{r.number}</b>
              <strong>{r.name}</strong>
              <small>{r.memberCount} member{r.memberCount > 1 ? "s" : ""}, you are {r.role === "admin" ? "the admin" : "a member"}</small>
              {netChip(r.net)}
            </Link>
          ))}
        </div>
      )}

      <h2 className="sec">Recent activity</h2>
      {activity.length === 0 ? (
        <p className="muted">Expenses and payments will show up here.</p>
      ) : (
        <ul className="feed">
          {activity.map((a, i) => (
            <li key={i}>
              <span className={"dot " + (a.type === "payment" ? "receive" : "brass")} />
              <div>
                <div>{a.text}</div>
                <small className="muted">{a.room}, {fdate(a.date)}</small>
              </div>
            </li>
          ))}
        </ul>
      )}

      {modal === "create" && <CreateRoom onClose={() => setModal("")} onDone={(id) => nav(`/room/${id}`)} />}
      {modal === "join" && <JoinRoom onClose={() => setModal("")} onDone={(id) => nav(`/room/${id}`)} />}
    </>
  );
}

function CreateRoom({ onClose, onDone }) {
  const [f, setF] = useState({ name: "", number: "", description: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const { data } = await api.post("/rooms", f);
      onDone(data._id);
    } catch (x) {
      setErr(errMsg(x));
    }
    setBusy(false);
  };
  return (
    <Modal title="New room" onClose={onClose}>
      <form onSubmit={submit} className="stack">
        <label>Room name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Flat mates" required /></label>
        <label>Room number<input value={f.number} onChange={(e) => setF({ ...f, number: e.target.value })} placeholder="204" required /></label>
        <label>Description (optional)<input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
        {err && <div className="err">{err}</div>}
        <button className="btn" disabled={busy}>{busy ? "Creating" : "Create room"}</button>
      </form>
    </Modal>
  );
}

function JoinRoom({ onClose, onDone }) {
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const { data } = await api.post("/rooms/join", { code });
      onDone(data._id);
    } catch (x) {
      setErr(errMsg(x));
    }
    setBusy(false);
  };
  return (
    <Modal title="Join a room" onClose={onClose}>
      <form onSubmit={submit} className="stack">
        <label>Invitation code<input value={code} onChange={(e) => setCode(e.target.value)} placeholder="A1B2C3" required autoFocus /></label>
        {err && <div className="err">{err}</div>}
        <button className="btn" disabled={busy}>{busy ? "Joining" : "Join room"}</button>
      </form>
    </Modal>
  );
}
