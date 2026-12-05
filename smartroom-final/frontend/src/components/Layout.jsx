import { Link, Outlet, useNavigate } from "react-router-dom";
import { closeSocket } from "../socket";
import { me } from "../utils";

export default function Layout() {
  const nav = useNavigate();
  const user = me();
  const logout = () => {
    closeSocket();
    localStorage.clear();
    nav("/login");
  };
  return (
    <>
      <header className="top">
        <Link to="/dashboard" className="logo">
          <span className="logomark" aria-hidden="true" />
          SmartRoom
        </Link>
        <div className="who">
          <span>{user.name}</span>
          <button className="btn ghost sm light" onClick={logout}>Logout</button>
        </div>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}
