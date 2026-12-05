import { once } from "node:events";
import { connect, createServer, type Socket } from "node:net";

/**
 * DB 앞에서 연결을 이어 주는 TCP 중계 서버입니다. `stopAnswering` 뒤에는 연결을 받기만 하고
 * 어느 쪽으로도 바이트를 넘기지 않아서, 멈춘 DB(`docker pause`)처럼 보입니다.
 */
export async function createDbRelay(upstreamUrl: string) {
  const upstream = new URL(upstreamUrl);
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

    const db = connect(Number(upstream.port), upstream.hostname);

    track(db);
    client.on("close", () => db.destroy());
    db.on("close", () => client.destroy());
    client.on("data", (chunk) => {
      if (answering) {
        db.write(chunk);
      }
    });
    db.on("data", (chunk) => {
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

  const url = new URL(upstreamUrl);

  url.hostname = "127.0.0.1";
  url.port = String(address.port);

  return {
    url: url.toString(),
    stopAnswering(): void {
      answering = false;
    },
    async close(): Promise<void> {
      for (const socket of sockets) {
        socket.destroy();
      }

      server.close();
      await once(server, "close");
    },
  };
}
