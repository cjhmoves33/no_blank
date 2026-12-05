import { once } from "node:events";
import { connect, createServer, type Socket } from "node:net";

export async function createDbRelay(upstreamUrl: string) {
  const url = new URL(upstreamUrl);
  const upstreamPort = Number(url.port);
  const upstreamHost = url.hostname;
  const sockets = new Set<Socket>();
  let answering = true;

  function track(socket: Socket): void {
    sockets.add(socket);
    socket.on("error", () => socket.destroy());
    socket.on("close", () => sockets.delete(socket));
  }

  const server = createServer((client) => {
    track(client);

    if (!answering) {
      return;
    }

    const upstreamSocket = connect(upstreamPort, upstreamHost);

    track(upstreamSocket);
    client.on("close", () => upstreamSocket.destroy());
    upstreamSocket.on("close", () => client.destroy());
    client.on("data", (chunk) => {
      if (answering) {
        upstreamSocket.write(chunk);
      }
    });
    upstreamSocket.on("data", (chunk) => {
      if (answering) {
        client.write(chunk);
      }
    });
  });

  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  const address = server.address();

  if (address === null || typeof address === "string") {
    throw new Error("중계 서버의 포트를 알 수 없습니다");
  }

  url.hostname = "127.0.0.1";
  url.port = String(address.port);

  return {
    url: url.toString(),
    stopAnswering(): void {
      answering = false;
    },
    restart(): void {
      this.dropConnections();
      answering = true;
    },
    dropConnections(): void {
      for (const socket of sockets) {
        socket.destroy();
      }
    },
    async close(): Promise<void> {
      this.dropConnections();
      server.close();
      await once(server, "close");
    },
  };
}
