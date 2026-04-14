// -------------------------------------------------
// Viewer — receives the host's audio+video stream
// via WebRTC and plays it in a <video> element.
// Uses WebSocket only for signaling (SDP + ICE).
// -------------------------------------------------

// Connect to the signaling server and register as viewer
// WS URL is injected by the server via /config.js (sourced from .env)
const ws = new WebSocket(window.__CONFIG.wsUrl);
ws.onopen = () => ws.send(JSON.stringify({ role: "viewer" }));

const status = document.getElementById("status");

// Create peer connection immediately so it's ready when the offer arrives
let pc = new RTCPeerConnection({
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
});

// Send ICE candidates to the host via signaling
pc.onicecandidate = (e) => {
  if (e.candidate) {
    ws.send(JSON.stringify({ to: "host", candidate: e.candidate }));
  }
};

// Display connection state in the UI
pc.onconnectionstatechange = () => {
  status.textContent = "Connection: " + pc.connectionState;
};

// Collect remote tracks into a single stream and attach to video
const remoteStream = new MediaStream();
const videoEl = document.getElementById("video");

pc.ontrack = (e) => {
  console.log("Track received:", e.track.kind, e.track.readyState);
  remoteStream.addTrack(e.track);
  videoEl.srcObject = remoteStream;
  videoEl.play().catch((err) => console.warn("play() blocked:", err));
  // Show unmute button once media arrives
  document.getElementById("unmuteBtn").style.display = "inline-block";
};

// Unmute on user gesture
document.getElementById("unmuteBtn").onclick = () => {
  videoEl.muted = false;
  document.getElementById("unmuteBtn").style.display = "none";
};

// Handle signaling messages from the host
// Queue ICE candidates that arrive before the remote description is set
const pendingCandidates = [];

ws.onmessage = async (msg) => {
  const data = JSON.parse(msg.data);

  // Host sent an SDP offer — accept it and reply with an answer
  if (data.offer) {
    await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
    // Drain any ICE candidates that arrived before the offer
    for (const c of pendingCandidates) {
      await pc.addIceCandidate(new RTCIceCandidate(c));
    }
    pendingCandidates.length = 0;
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    ws.send(JSON.stringify({ to: "host", answer }));
  }

  // Host sent an ICE candidate
  if (data.candidate) {
    if (pc.remoteDescription) {
      await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
    } else {
      pendingCandidates.push(data.candidate);
    }
  }
};
