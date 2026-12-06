interface FakeServer {
  sockets: FakeWebSocket[];
  state: "up" | "down";
}

export const fakeServer: FakeServer = { sockets: [], state: "up" };

export function resetFakeServer(): void {
  fakeServer.sockets = [];
  fakeServer.state = "up";
}

export class FakeWebSocket extends EventTarget {
  static readonly OPEN = 1;
  readonly url: string;
  readonly createdAt = Date.now();
  readonly sent: string[] = [];
  readyState = 0;
  closedByPage = false;
  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;

  constructor(url: string | URL) {
    super();
    this.url = String(url);
    fakeServer.sockets.push(this);

    if (fakeServer.state === "down") {
      queueMicrotask(() => {
        hangUp(this);
      });
    }
  }

  send(data: string): void {
    if (this.readyState !== FakeWebSocket.OPEN) {
      throw new DOMException("still connecting", "InvalidStateError");
    }

    this.sent.push(data);
  }

  close(): void {
    this.closedByPage = true;
    queueMicrotask(() => {
      hangUp(this, 1005);
    });
  }
}

export function accept(socket: FakeWebSocket): void {
  const event = new Event("open");

  socket.readyState = FakeWebSocket.OPEN;
  socket.dispatchEvent(event);
  socket.onopen?.(event);
}

export function send(socket: FakeWebSocket, data: unknown): void {
  const event = new MessageEvent("message", { data });

  socket.dispatchEvent(event);
  socket.onmessage?.(event);
}

export function hangUp(socket: FakeWebSocket, code = 1006): void {
  const event = new CloseEvent("close", { code });

  socket.readyState = 3;
  socket.dispatchEvent(event);
  socket.onclose?.(event);
}

export function latestSocket(): FakeWebSocket {
  const socket = fakeServer.sockets.at(-1);

  if (socket === undefined) {
    throw new Error("페이지가 아직 연결하지 않았습니다");
  }

  return socket;
}
