// One shared WebSocket for live positions, opened only while someone listens.
// Polling stays active, so the map keeps working if the socket is down.
const listeners = new Set();
let socket = null;
let retryTimer = null;
let retryMs = 2000;

const socketUrl = () => {
  const base = new URL(
    import.meta.env.VITE_API_URL || "/",
    window.location.origin,
  );
  base.protocol = base.protocol === "https:" ? "wss:" : "ws:";
  base.pathname = "/ws";
  return base.toString();
};

const readPosition = (raw) => {
  const message = JSON.parse(raw);
  if (message?.type !== "LOCATION_UPDATE" || !message.position) return null;
  if (message.position.isPositioned === false) return null; // no GPS fix
  const imei = message.imei ?? message.position.imei;
  return imei ? { ...message.position, imei: String(imei) } : null;
};

const connect = () => {
  retryTimer = null;
  const ws = new WebSocket(socketUrl());
  socket = ws;
  ws.onopen = () => {
    retryMs = 2000;
  };
  ws.onmessage = (event) => {
    let fix = null;
    try {
      fix = readPosition(event.data);
    } catch {
      return; // not JSON
    }
    if (fix) listeners.forEach((listener) => listener(fix));
  };
  ws.onclose = () => {
    if (socket !== ws) return;
    socket = null;
    if (!listeners.size) return;
    retryTimer = setTimeout(connect, retryMs);
    retryMs = Math.min(retryMs * 2, 30000);
  };
};

export const subscribePositions = (listener) => {
  if (import.meta.env.VITE_LIVE_SOCKET === "false") return () => {};
  listeners.add(listener);
  if (!socket && !retryTimer) connect();
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    clearTimeout(retryTimer);
    retryTimer = null;
    const ws = socket;
    socket = null;
    ws?.close();
  };
};
