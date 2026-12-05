import api, { errMsg } from "../api";
import { useToast } from "./Toast";
import { me, fdate } from "../utils";

export default function MembersTab({ room, onChanged }) {
  const toast = useToast();
  const user = me();
  const isAdmin = room.myRole === "admin";

  const remove = async (m) => {
    if (!window.confirm(`Remove ${m.user.name} from this room?`)) return;
    try {
      await api.delete(`/rooms/${room._id}/members/${m.user._id}`);
      toast("Member removed", "ok");
      onChanged();
    } catch (e) {
      toast(errMsg(e), "err");
    }
  };

  return (
    <>
      <h2 className="sec tight">Members</h2>
      <p className="muted">Share the invitation code <b>{room.code}</b> so roommates can join this room.</p>
      <ul className="ledger">
        {room.members.map((m) => (
          <li key={m.user._id}>
            <div className="l-main">
              <b>{m.user.name}{m.user._id === user.id && " (you)"}</b>
              <small className="muted">{m.user.email}, joined {fdate(m.joinedAt)}</small>
            </div>
            <div className="l-side">
              <span className="chip settled">{m.role === "admin" ? "Admin" : "Member"}</span>
              {isAdmin && m.user._id !== user.id && <button className="link danger" onClick={() => remove(m)}>Remove</button>}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
