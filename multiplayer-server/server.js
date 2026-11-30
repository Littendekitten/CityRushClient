"use strict";
const http = require("node:http");
const { randomUUID } = require("node:crypto");
const { WebSocketServer, WebSocket } = require("ws");
const PORT = Number(process.env.PORT) || 10000;
const MAX_ROOM_PLAYERS = 12;
const MAX_PAYLOAD = 4096;
const rooms = new Map();
const clients = new Set();
let shuttingDown = false;

function send(ws, payload) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload));
}
function roomFor(name) {
  let room = rooms.get(name);
  if (!room) { room = new Map(); rooms.set(name, room); }
  return room;
}
function broadcast(room, payload, except = null) {
  const encoded = JSON.stringify(payload);
  for (const player of room.values()) {
    if (player.ws !== except && player.ws.readyState === WebSocket.OPEN) player.ws.send(encoded);
  }
}
function cleanString(value, max, fallback = "") {
  return String(value ?? fallback).replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max) || fallback;
}
function leave(ws) {
  const state = ws.player;
  if (!state) { clients.delete(ws); return; }
  const room = rooms.get(state.room);
  if (room) {
    room.delete(state.id);
    broadcast(room, { type: "peer-left", playerId: state.id }, ws);
    if (!room.size) rooms.delete(state.room);
  }
  ws.player = null;
  clients.delete(ws);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  if (url.pathname === "/health") {
    const players = [...rooms.values()].reduce((sum, room) => sum + room.size, 0);
    res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    res.end(JSON.stringify({ ok: true, service: "cityrush-multiplayer", rooms: rooms.size, players, uptimeSeconds: Math.round(process.uptime()) }));
    return;
  }
  if (url.pathname === "/") {
    res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
    res.end("CityRush Multiplayer relay is running. See /health.");
    return;
  }
  res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }); res.end("Not found");
});
const wss = new WebSocketServer({ server, path: "/ws", maxPayload: MAX_PAYLOAD, perMessageDeflate: false });
wss.on("connection", ws => {
  clients.add(ws); ws.isAlive = true; ws.player = null; ws.lastStateAt = 0;
  ws.on("pong", () => { ws.isAlive = true; });
  ws.on("message", raw => {
    if (shuttingDown) return send(ws, { type: "error", message: "Server is restarting." });
    let msg; try { msg = JSON.parse(raw.toString()); } catch { return send(ws, { type: "error", message: "Invalid JSON." }); }
    if (!msg || typeof msg !== "object") return send(ws, { type: "error", message: "Invalid message." });
    if (msg.type === "join") {
      if (ws.player) return send(ws, { type: "error", message: "Already joined a room." });
      const roomName = cleanString(msg.room, 24, "lobby");
      if (!/^[A-Za-z0-9_-]{3,24}$/.test(roomName)) return send(ws, { type: "error", message: "Room codes must be 3–24 letters, numbers, underscores or hyphens." });
      const room = roomFor(roomName);
      if (room.size >= MAX_ROOM_PLAYERS) return send(ws, { type: "error", message: `This room is full (${MAX_ROOM_PLAYERS} players maximum).` });
      const player = { id: randomUUID(), name: cleanString(msg.name, 20, "Player"), room: roomName, version: "0.2-online", position: { x: 0, y: 0, z: 0 }, yaw: 0, ws };
      ws.player = player; room.set(player.id, player);
      send(ws, { type: "joined", playerId: player.id, room: roomName, maxPlayers: MAX_ROOM_PLAYERS });
      send(ws, { type: "snapshot", players: [...room.values()].filter(item => item.id !== player.id).map(({ id, name, position, yaw }) => ({ id, name, position, yaw })) });
      broadcast(room, { type: "peer-joined", player: { id: player.id, name: player.name, position: player.position, yaw: player.yaw } }, ws);
      return;
    }
    if (msg.type === "state") {
      const player = ws.player; if (!player) return send(ws, { type: "error", message: "Join a room before sending player state." });
      const now = Date.now(); if (now - ws.lastStateAt < 55) return; ws.lastStateAt = now;
      const p = msg.position || {};
      const values = [Number(p.x), Number(p.y), Number(p.z)];
      if (!values.every(Number.isFinite) || Math.abs(values[0]) > 3000 || Math.abs(values[2]) > 3000 || values[1] < -5 || values[1] > 100) return;
      player.position = { x: values[0], y: values[1], z: values[2] };
      player.yaw = Number.isFinite(Number(msg.yaw)) ? Number(msg.yaw) : 0;
      const room = rooms.get(player.room);
      if (room) broadcast(room, { type: "state", player: { id: player.id, name: player.name, position: player.position, yaw: player.yaw } }, ws);
    }
  });
  ws.on("close", () => leave(ws));
  ws.on("error", () => leave(ws));
});
const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false; ws.ping();
  }
}, 25000);
heartbeat.unref();
server.keepAliveTimeout = 65000;
server.listen(PORT, "0.0.0.0", () => console.log(`CityRush multiplayer relay listening on ${PORT}`));
function shutdown() {
  if (shuttingDown) return; shuttingDown = true; clearInterval(heartbeat);
  for (const ws of wss.clients) { send(ws, { type: "server-restarting" }); ws.close(1012, "Server restarting"); }
  wss.close(() => server.close(() => process.exit(0)));
  setTimeout(() => process.exit(1), 25000).unref();
}
process.on("SIGTERM", shutdown); process.on("SIGINT", shutdown);
