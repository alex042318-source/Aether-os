# Aether OS — Alpha 0.1

A first working prototype of the phone-tracker + spatial-display architecture.

## Included in this alpha
- React/Vite spatial workspace UI.
- Phone tracker mode with camera preview.
- MediaPipe Hand Landmarker (up to two hands).
- Visible landmark skeleton overlay.
- WebSocket relay for hand landmark data.
- Laptop display mode with live tracker status.
- Basic window add/minimize/reposition/close controls.

## Requirements
- Node.js 20 or newer.
- Android Chrome on the phone.
- Both devices on the same network for local relay.

## Run on the JioBook
```bash
npm install
```
Open two terminals:

Terminal 1:
```bash
npm run server
```

Terminal 2:
```bash
npm run dev
```

Open the Vite URL on the laptop. The WebSocket server is on port `8787`.

## Connect the phone
The phone must be able to reach the laptop's LAN IP. On the phone open:
```text
http://LAPTOP_LAN_IP:5173/?mode=tracker&ws=ws://LAPTOP_LAN_IP:8787
```

On the laptop open:
```text
http://localhost:5173/?mode=display&ws=ws://localhost:8787
```

### Camera security note
Modern mobile browsers generally block camera access on ordinary HTTP LAN addresses. Camera access works on HTTPS origins or localhost. For phone testing over Wi-Fi, expose the Vite app through an HTTPS tunnel and set `ws=` to a secure WebSocket (`wss://`) endpoint. Do not use an untrusted public tunnel for sensitive camera sessions.

## Build
```bash
npm run build
```

## Current scope / honest limitations
This is an Alpha 0.1 prototype, not a full VR headset OS. It currently detects hand landmarks and relays them; pinch/grab gesture classification, stable 6DoF world tracking, spatial anchors, and actual OS-level app embedding are not implemented yet. The current display windows are Aether UI surfaces, not native laptop application windows.
