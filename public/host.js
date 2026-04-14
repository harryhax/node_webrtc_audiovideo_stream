// -------------------------------------------------
// Host — captures local camera + mic and streams
// audio+video to the viewer via WebRTC.
// Uses WebSocket only for signaling (SDP + ICE).
// -------------------------------------------------

// Connect to the signaling server and register as host
// WS URL is injected by the server via /config.js (sourced from .env)
const ws = new WebSocket(window.__CONFIG.wsUrl);
ws.onopen = () => ws.send(JSON.stringify({ role: "host" }));

let pc;  // RTCPeerConnection (created on button click)
const status = document.getElementById("status");

document.getElementById("startBtn").onclick = async () => {
  // Create a new peer connection with STUN servers for ICE candidate discovery
  pc = new RTCPeerConnection({
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
  });

  // Send ICE candidates to the viewer via signaling
  pc.onicecandidate = (e) => {
    if (e.candidate) {
      ws.send(JSON.stringify({ to: "viewer", candidate: e.candidate }));
    }
  };

  // Display connection state in the UI
  pc.onconnectionstatechange = () => {
    status.textContent = "Connection: " + pc.connectionState;
  };

  // Capture camera + microphone
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });

  // Show a local preview (muted in HTML to allow autoplay)
  document.getElementById("preview").srcObject = stream;

  // Attach every track (audio + video) to the peer connection
  stream.getTracks().forEach((t) => pc.addTrack(t, stream));

  // Generate an SDP offer and send it to the viewer
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  ws.send(JSON.stringify({ to: "viewer", offer }));

  status.textContent = "Waiting for viewer...";
};

// Handle signaling messages from the viewer
// Queue ICE candidates that arrive before the remote description is set
const pendingCandidates = [];

ws.onmessage = async (msg) => {
  const data = JSON.parse(msg.data);

  // Viewer accepted — apply their SDP answer
  if (data.answer) {
    await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
    // Drain any ICE candidates that arrived before the answer
    for (const c of pendingCandidates) {
      await pc.addIceCandidate(new RTCIceCandidate(c));
    }
    pendingCandidates.length = 0;
  }

  // Viewer sent an ICE candidate
  if (data.candidate) {
    if (pc && pc.remoteDescription) {
      await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
    } else {
      pendingCandidates.push(data.candidate);
    }
  }
};
