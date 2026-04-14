# WebRTC Audio + Video Streaming

A minimal WebRTC demo written in node with a host broadcasting audio and video to a single viewer, using WebSockets for signaling.

## How It Works

```
┌──────────┐       WebSocket        ┌──────────┐       WebSocket        ┌──────────┐
│   Host   │ ◄───────────────────► │  Server  │ ◄───────────────────► │  Viewer  │
│ (camera  │    signaling relay     │ (Node +  │    signaling relay     │ (receives │
│  + mic)  │                        │ Express) │                        │  stream)  │
└──────────┘                        └──────────┘                        └──────────┘
      │                                                                       │
      └──────────────── WebRTC peer-to-peer media ────────────────────────────┘
```

1. **Server** (`server.js`) — An Express server that serves the static HTML/JS files and runs a WebSocket server for signaling. It does not touch media data; it only relays SDP offers/answers and ICE candidates between host and viewer.

2. **Host** (`public/host.html` + `public/host.js`) — Captures the user's camera and microphone via `getUserMedia`, creates a WebRTC peer connection, generates an SDP offer, and sends it to the viewer through the signaling server. Shows a local preview of the camera feed.

3. **Viewer** (`public/viewer.html` + `public/viewer.js`) — Receives the SDP offer from the signaling server, creates an SDP answer, and establishes a peer-to-peer WebRTC connection with the host. Displays the incoming audio+video stream in a `<video>` element.

### Signaling Flow

1. Host and Viewer each open a WebSocket and register their role (`host` / `viewer`).
2. Host clicks "Start Streaming" → captures media → creates an SDP offer → sends it via WebSocket.
3. Server relays the offer to the Viewer.
4. Viewer sets the offer as remote description → creates an SDP answer → sends it back.
5. Server relays the answer to the Host.
6. Both sides exchange ICE candidates through the server until a direct peer-to-peer connection is established.
7. Media flows directly between Host and Viewer (not through the server).

## Setup

```bash
npm install
```

## Configuration

Copy or edit `.env` to set:

```
PORT=3000
WS_URL=ws://localhost:3000
```

`WS_URL` is injected into the client at runtime via a dynamic `/config.js` endpoint — no build step required.

## Running

```bash
npm start
```

- **Host:** open `http://localhost:3000/host.html` and click **Start Streaming**
- **Viewer:** open `http://localhost:3000/viewer.html` in another tab/browser

## Requirements

- Node.js 18+
- A browser with WebRTC support (Chrome, Firefox, Edge, Safari)
- Camera and microphone access (for the host)

## License

MIT — see [LICENSE](LICENSE).

## Author

**Harry Scanlan** (HarryHax)
- Website: [harryhax.com](https://harryhax.com)
- Email: [me@harryhax.com](mailto:me@harryhax.com)
- GitHub: [@HarryHax](https://github.com/HarryHax)
