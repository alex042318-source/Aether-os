import React, { useCallback, useEffect, useRef, useState } from "react";
import { Files, Monitor, Smartphone, Camera, Hand, Settings2, Wifi, WifiOff, Maximize2, Minus, X, CircleHelp } from "lucide-react";
import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";

const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/wasm";
const MODEL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

function getWsUrl() {
  const params = new URLSearchParams(location.search);
  const override = params.get("ws");
  if (override) return override;
  return `ws://${location.hostname || "localhost"}:8787`;
}

function App() {
  const [mode, setMode] = useState(new URLSearchParams(location.search).get("mode") === "display" ? "display" : "tracker");
  const [status, setStatus] = useState("Idle");
  const [hands, setHands] = useState([]);
  const [connected, setConnected] = useState(false);
  const [wsUrl, setWsUrl] = useState(getWsUrl());
  const [showSettings, setShowSettings] = useState(false);
  const [windows, setWindows] = useState([
    { id: 1, title: "Welcome to Aether", body: "Spatial workspace · Alpha 0.1", x: 12, y: 16, minimized: false },
    { id: 2, title: "Hand tracking", body: "Waiting for phone tracker…", x: 48, y: 34, minimized: false }
  ]);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const landmarkerRef = useRef(null);
  const streamRef = useRef(null);
  const socketRef = useRef(null);
  const rafRef = useRef(0);
  const lastSentRef = useRef(0);

  const connect = useCallback(() => {
    try {
      const ws = new WebSocket(wsUrl);
      socketRef.current = ws;
      ws.onopen = () => { setConnected(true); setStatus("Linked to Aether Core"); ws.send(JSON.stringify({ type: "hello", role: mode })); };
      ws.onclose = () => setConnected(false);
      ws.onerror = () => setStatus("Link unavailable — check server address");
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === "hands") {
            setHands(data.hands || []);
            setWindows(current => current.map(w => w.id === 2 ? { ...w, body: `${data.hands.length} hand(s) · live landmarks received` } : w));
          }
        } catch {}
      };
    } catch { setStatus("Could not create connection"); }
  }, [wsUrl, mode]);

  useEffect(() => {
    connect();
    return () => { socketRef.current?.close(); };
  }, [connect]);

  const stopCamera = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setStatus("Camera stopped");
  }, []);

  const startCamera = useCallback(async () => {
    try {
      setStatus("Requesting camera…");
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setStatus("Loading hand model…");
      const vision = await FilesetResolver.forVisionTasks(WASM);
      landmarkerRef.current = await HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: MODEL, delegate: "GPU" },
        runningMode: "VIDEO",
        numHands: 2,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5
      });
      setStatus("Tracking active");
      const loop = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || !landmarkerRef.current || video.readyState < 2) {
          rafRef.current = requestAnimationFrame(loop); return;
        }
        const result = landmarkerRef.current.detectForVideo(video, performance.now());
        const ctx = canvas.getContext("2d");
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const normalized = (result.landmarks || []).map((landmarks) => landmarks.map(p => ({ x: p.x, y: p.y, z: p.z })));
        for (const points of normalized) {
          ctx.lineWidth = Math.max(2, canvas.width / 400);
          ctx.strokeStyle = "#9bf6e6";
          ctx.fillStyle = "#f4fbff";
          const links = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
          for (const [a,b] of links) {
            ctx.beginPath(); ctx.moveTo(points[a].x * canvas.width, points[a].y * canvas.height);
            ctx.lineTo(points[b].x * canvas.width, points[b].y * canvas.height); ctx.stroke();
          }
          points.forEach(p => { ctx.beginPath(); ctx.arc(p.x * canvas.width, p.y * canvas.height, Math.max(3, canvas.width / 180), 0, Math.PI * 2); ctx.fill(); });
        }
        setHands(normalized);
        const now = performance.now();
        if (socketRef.current?.readyState === WebSocket.OPEN && now - lastSentRef.current > 45) {
          socketRef.current.send(JSON.stringify({ type: "hands", hands: normalized, timestamp: Date.now() }));
          lastSentRef.current = now;
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    } catch (error) {
      setStatus(error?.message || "Camera/model failed to start");
    }
  }, []);

  useEffect(() => () => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach(t => t.stop());
    landmarkerRef.current?.close?.();
  }, []);

  const addWindow = () => setWindows(items => [...items, { id: Date.now(), title: "New spatial window", body: "Aether app surface", x: 20 + Math.random()*35, y: 20 + Math.random()*35, minimized: false }]);
  const updateWindow = (id, patch) => setWindows(items => items.map(w => w.id === id ? { ...w, ...patch } : w));

  return <main className="shell">
    <header className="topbar">
      <div className="brand"><div className="brandMark">A</div><div><b>AETHER</b><small>SPATIAL OS · ALPHA 0.1</small></div></div>
      <div className="topActions">
        <span className={`connection ${connected ? "online" : ""}`}><i />{connected ? "CORE LINKED" : "CORE OFFLINE"}</span>
        <button className="iconBtn" onClick={() => setShowSettings(v => !v)} aria-label="Settings"><Settings2 size={18}/></button>
      </div>
    </header>

    {showSettings && <section className="settings panel">
      <div className="sectionTitle">AETHER CORE CONNECTION</div>
      <label>WebSocket server URL</label>
      <input value={wsUrl} onChange={e => setWsUrl(e.target.value)} />
      <button className="primary small" onClick={() => { socketRef.current?.close(); connect(); setShowSettings(false); }}>Reconnect</button>
      <p>Both devices must connect to the same Aether Core server.</p>
    </section>}

    <nav className="modebar">
      <button className={mode === "tracker" ? "selected" : ""} onClick={() => { setMode("tracker"); location.href = "?mode=tracker"; }}><Smartphone size={16}/> Phone tracker</button>
      <button className={mode === "display" ? "selected" : ""} onClick={() => { setMode("display"); location.href = "?mode=display"; }}><Monitor size={16}/> Spatial display</button>
    </nav>

    {mode === "tracker" ? <section className="trackerLayout">
      <div className="cameraPanel panel">
        <div className="panelHead"><span><Camera size={16}/> LIVE CAMERA TRACKER</span><span className="liveDot">● LIVE</span></div>
        <div className="cameraView">
          <video ref={videoRef} playsInline muted />
          <canvas ref={canvasRef} />
          {!streamRef.current && <div className="cameraPlaceholder"><Camera size={34}/><b>Camera preview</b><span>Start tracking to activate the camera</span></div>}
          <div className="cameraTag"><span className="pulse"/> {status}</div>
        </div>
        <div className="cameraControls">
          <button className="primary" onClick={startCamera}><Camera size={16}/> Start tracking</button>
          <button className="secondary" onClick={stopCamera}><X size={16}/> Stop</button>
        </div>
      </div>
      <aside className="sideStack">
        <div className="panel handPanel">
          <div className="panelHead"><span><Hand size={16}/> HAND TELEMETRY</span><span className="muted">{hands.length}/2</span></div>
          <div className="handCount">{hands.length.toString().padStart(2,"0")} <small>HANDS DETECTED</small></div>
          <div className="handStatus">{hands.length ? "Landmarks tracking normally" : "Show your hand to the camera"}</div>
          <div className="landmarkGrid">{[0,1,2,3,4].map((n)=><div key={n}><b>{hands[0] ? "●" : "—"}</b><small>{["WRIST","THUMB","INDEX","MIDDLE","PINKY"][n]}</small></div>)}</div>
        </div>
        <div className="panel instructionPanel">
          <div className="panelHead"><span><CircleHelp size={16}/> ALPHA INPUTS</span></div>
          <p><b>Current build:</b> hand landmark acquisition and live relay.</p>
          <p>Gesture classification (pinch, grab, move) comes next, after camera tracking is verified on your phone.</p>
        </div>
      </aside>
    </section> : <section className="workspace">
      <div className="workspaceIntro"><div><span className="eyebrow">AETHER / WORKSPACE</span><h1>Your space.<br/><em>Your rules.</em></h1><p>Move beyond flat screens.</p></div><button className="primary" onClick={addWindow}><Files size={16}/> New window</button></div>
      <div className="spatialStage">
        <div className="orb orbOne"/><div className="orb orbTwo"/>
        <div className="stageGrid"/>
        {windows.map(w => <article key={w.id} className={`appWindow ${w.minimized ? "minimized" : ""}`} style={{left:`${w.x}%`,top:`${w.y}%`}}>
          <div className="windowBar"><span className="windowGlyph"/> <b>{w.title}</b><div className="windowActions"><button onClick={() => updateWindow(w.id,{minimized:!w.minimized})}><Minus size={13}/></button><button onClick={() => updateWindow(w.id,{x:8+Math.random()*50,y:10+Math.random()*45})}><Maximize2 size={13}/></button><button onClick={() => setWindows(items=>items.filter(x=>x.id!==w.id))}><X size={13}/></button></div></div>
          {!w.minimized && <div className="windowBody">{w.body}</div>}
        </article>)}
        <div className="stageHint"><Wifi size={14}/> {connected ? "Phone tracker connected" : "Waiting for phone tracker"} · Alpha workspace</div>
      </div>
    </section>}

    <footer><span>AETHER CORE <b>0.1.0</b></span><span>LOCAL-FIRST SPATIAL INTERFACE</span><span>BUILT FOR EXPERIMENTATION ✦</span></footer>
  </main>;
}

export default App;
