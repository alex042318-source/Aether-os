import { WebSocketServer } from "ws";
import { createServer } from "http";

const server = createServer((req, res) => {
  res.writeHead(200, { "content-type": "text/plain" });
  res.end("Aether Core Alpha 0.1 is running.");
});
const wss = new WebSocketServer({ server });
const clients = new Set();

wss.on("connection", socket => {
  clients.add(socket);
  socket.on("message", raw => {
    let message;
    try { message = JSON.parse(raw.toString()); } catch { return; }
    if (message.type === "hands") {
      for (const client of clients) {
        if (client !== socket && client.readyState === 1) client.send(JSON.stringify(message));
      }
    }
  });
  socket.on("close", () => clients.delete(socket));
});
server.listen(8787, "0.0.0.0", () => {
  console.log("Aether Core listening on port 8787");
});