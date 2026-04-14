// -------------------------------------------------
// Server — Express static file server + WebSocket
// signaling relay for WebRTC peer connections.
// No media passes through the server; it only
// forwards SDP offers/answers and ICE candidates.
// -------------------------------------------------

import "dotenv/config";          // load .env into process.env
import express from "express";
import { WebSocketServer } from "ws";
import path from "path";
import { fileURLToPath } from "url";

// ESM equivalent of __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Dynamic config endpoint — injects .env values into a JS file
// so the client can read them at runtime without a build step.
const WS_URL = process.env.WS_URL || `ws://localhost:${PORT}`;
app.get("/config.js", (_req, res) => {
  res.type("application/javascript");
  res.send(`window.__CONFIG = { wsUrl: ${JSON.stringify(WS_URL)} };`);
});

// Serve the host & viewer HTML/JS from /public
app.use(express.static(path.join(__dirname, "public")));

const server = app.listen(PORT, () => {
  console.log("Server running on http://localhost:" + PORT + "/host.html");
  console.log("Client running on http://localhost:" + PORT + "/viewer.html");
});

// --- WebSocket signaling server ---
const wss = new WebSocketServer({ server });

// Track the single host and single viewer socket
let hostSocket = null;
let viewerSocket = null;

wss.on("connection", (ws) => {
  ws.on("message", (msg) => {
    const data = JSON.parse(msg);

    // First message from a client identifies its role
    if (data.role === "host") {
      hostSocket = ws;
      console.log("Host connected");
      return;
    }

    if (data.role === "viewer") {
      viewerSocket = ws;
      console.log("Viewer connected");
      return;
    }

    // All subsequent messages are signaling data
    // (offers, answers, ICE candidates) — relay to the other peer
    if (data.to === "viewer" && viewerSocket)
      viewerSocket.send(JSON.stringify(data));

    if (data.to === "host" && hostSocket)
      hostSocket.send(JSON.stringify(data));
  });

  // Clean up references when a peer disconnects
  ws.on("close", () => {
    if (ws === hostSocket) hostSocket = null;
    if (ws === viewerSocket) viewerSocket = null;
  });
});
