import { io } from "socket.io-client";
import { API_URL } from "./api";

let s = null;

export function getSocket() {
  if (!s) {
    s = io(API_URL, { auth: (cb) => cb({ token: localStorage.getItem("token") }) });
  }
  return s;
}

export function closeSocket() {
  if (s) {
    s.disconnect();
    s = null;
  }
}
