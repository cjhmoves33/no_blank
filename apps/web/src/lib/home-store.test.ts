import type { Stance } from "@no-blank/room-rules";
import type { SelfFrame } from "@no-blank/room-scene";
import type { Occupant, ServerMessage } from "@no-blank/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CurtainLayer } from "./dim-curtain";
import {
  accept,
  fakeServer,
  FakeWebSocket,
  latestSocket,
  resetFakeServer,
  send,
} from "./fake-web-socket";

vi.mock("@no-blank/room-scene", () => ({
  characterModelState: () => "loaded",
}));

const BOT: Occupant = {
  id: 3,
  name: "봇",
  at: { x: 2.25, z: 4.75 },
  facing: 0,
  away: false,
  owner: false,
};

const START: Stance = { at: { x: 1.5, z: 2.5 }, facing: 0.8 };

let reducedMotion = false;

class FakeWindow extends EventTarget {
  matchMedia(): { readonly matches: boolean } {
    return { matches: reducedMotion };
  }
}

class FakeDocument extends EventTarget {
  visibilityState: DocumentVisibilityState = "visible";
}

let page: FakeDocument;

class FakeAnimation {
  running = true;
  readonly finished: Promise<unknown>;
  end: () => void = () => {};
  private abort: (reason: unknown) => void = () => {};

  constructor() {
    this.finished = new Promise((resolve, reject) => {
      this.end = () => {
        this.running = false;
        resolve(this);
      };

      this.abort = reject;
    });
  }

  cancel(): void {
    this.running = false;
    this.abort(new DOMException("취소됨", "AbortError"));
  }
}

class FakeCurtain implements CurtainLayer {
  readonly animations: FakeAnimation[] = [];

  animate(): FakeAnimation {
    const animation = new FakeAnimation();

    this.animations.push(animation);

    return animation;
  }

  getAnimations(): readonly FakeAnimation[] {
    return this.animations.filter((animation) => animation.running);
  }
}

function serverSays(message: ServerMessage): void {
  send(latestSocket(), JSON.stringify(message));
}

function sentMessages(): unknown[] {
  return latestSocket().sent.map((data): unknown => JSON.parse(data));
}

function frameAt(stance: Stance): SelfFrame {
  return { stance, view: { position: [0, 2, 0], target: [0, 1, 0], fov: 50 } };
}

function startEntering(
  home: Awaited<ReturnType<typeof freshHome>>,
): () => void {
  const leave = home.subscribeToHome(() => {});

  accept(latestSocket());
  serverSays({ kind: "welcome", occupants: [BOT], asOwner: false });
  home.dispatchEntry({ kind: "open", start: START });
  home.dispatchEntry({ kind: "submit", typed: "모모", start: START });
  serverSays({ kind: "entered", id: 7 });

  return leave;
}

async function enterRoom(home: Awaited<ReturnType<typeof freshHome>>) {
  startEntering(home);
  home.dispatchEntry({ kind: "showEnded" });
}

async function freshHome() {
  vi.resetModules();

  return import("./home-store");
}

describe("홈 store", () => {
  beforeEach(() => {
    resetFakeServer();
    reducedMotion = false;
    page = new FakeDocument();
    vi.stubGlobal("WebSocket", FakeWebSocket);
    vi.stubGlobal("window", new FakeWindow());
    vi.stubGlobal("document", page);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("처음 구독하면 홈에 연결하고, 마지막 구독이 풀리면 연결을 닫는다", async () => {
    const home = await freshHome();
    const leaveFirst = home.subscribeToHome(() => {});
    const leaveSecond = home.subscribeToHome(() => {});

    expect(fakeServer.sockets).toHaveLength(1);
    leaveFirst();
    expect(latestSocket().closedByPage).toBe(false);
    leaveSecond();
    expect(latestSocket().closedByPage).toBe(true);
  });

  it("server 가 보낸 입장한 사람과 말풍선을 돌려주고, 받을 때마다 구독자에게 알린다", async () => {
    const home = await freshHome();
    let changes = 0;

    home.subscribeToHome(() => {
      changes += 1;
    });
    accept(latestSocket());
    serverSays({ kind: "welcome", occupants: [BOT], asOwner: false });
    serverSays({ kind: "said", id: BOT.id, text: "안녕" });

    expect(home.occupantsSnapshot()).toEqual([BOT]);
    expect(home.visitorSeatsSnapshot()).toBe(1);
    expect(home.speechBubblesSnapshot().get(BOT.id)?.text).toBe("안녕");
    expect(changes).toBe(2);
  });

  it("이름을 적고 입장하면 enter 를 보내고, 방 안에 들어온 뒤에만 말을 보낸다", async () => {
    const home = await freshHome();

    home.subscribeToHome(() => {});
    accept(latestSocket());
    serverSays({ kind: "welcome", occupants: [], asOwner: false });
    home.dispatchEntry({ kind: "open", start: START });
    home.dispatchEntry({ kind: "submit", typed: "모모", start: START });
    serverSays({ kind: "entered", id: 7 });
    home.say("너무 일러");
    home.dispatchEntry({ kind: "showEnded" });
    home.say("안녕");

    expect(sentMessages()).toEqual([
      { kind: "enter", name: "모모", at: START.at, facing: START.facing },
      { kind: "say", text: "안녕" },
    ]);
    expect(home.entrySnapshot().entry.stage.kind).toBe("inside");
  });

  it("방 안에서 자기 캐릭터가 움직이면 moved 를 보낸다", async () => {
    const home = await freshHome();

    await enterRoom(home);
    home.trackSelf(frameAt({ at: { x: 2, z: 3 }, facing: 0.8 }));

    expect(sentMessages().at(-1)).toEqual({
      kind: "moved",
      at: { x: 2, z: 3 },
      facing: 0.8,
    });
  });

  it("다른 사람이 움직여도 입장 상태는 같은 값으로 남는다", async () => {
    const home = await freshHome();

    await enterRoom(home);
    const before = home.entrySnapshot();

    serverSays({ kind: "moved", id: BOT.id, at: { x: 1, z: 1 }, facing: 1 });

    expect(home.occupantsSnapshot()[0]?.at).toEqual({ x: 1, z: 1 });
    expect(home.entrySnapshot()).toBe(before);
  });

  it("탭이 숨겨진 채 구독하면 숨긴 것으로 알고, 탭이 다시 보이면 보이는 것으로 안다", async () => {
    page.visibilityState = "hidden";
    const home = await freshHome();

    home.subscribeToHome(() => {});
    expect(home.entrySnapshot().entry.hidden).toBe(true);
    page.visibilityState = "visible";
    page.dispatchEvent(new Event("visibilitychange"));

    expect(home.entrySnapshot().entry.hidden).toBe(false);
  });

  it("구독이 모두 풀리면 탭 가림을 더 듣지 않는다", async () => {
    const home = await freshHome();

    home.subscribeToHome(() => {})();
    page.visibilityState = "hidden";
    page.dispatchEvent(new Event("visibilitychange"));

    expect(home.entrySnapshot().entry.hidden).toBe(false);
  });

  it("활동이 없어 다시 연결하기를 쉬는 동안 마우스를 움직이면 다시 연결한다", async () => {
    vi.useFakeTimers();
    fakeServer.state = "down";
    const home = await freshHome();

    home.subscribeToHome(() => {});
    await vi.advanceTimersByTimeAsync(6 * 60 * 1000);
    const tried = fakeServer.sockets.length;

    await vi.advanceTimersByTimeAsync(60 * 1000);
    expect(fakeServer.sockets).toHaveLength(tried);
    window.dispatchEvent(new Event("pointermove"));

    expect(fakeServer.sockets).toHaveLength(tried + 1);
  });

  it("동작 줄이기를 켰으면 입장 연출로 넘어갈 때 막을 재생하고, 가장 어두울 때 방 안으로 바뀐다", async () => {
    reducedMotion = true;
    const home = await freshHome();
    const { attachCurtain } = await import("./dim-curtain");
    const curtain = new FakeCurtain();

    attachCurtain(curtain);
    startEntering(home);
    expect(home.entrySnapshot().entry.stage.kind).toBe("arriving");
    curtain.animations[0]?.end();

    await vi.waitFor(() => {
      expect(home.entrySnapshot().entry.stage.kind).toBe("inside");
    });
  });

  it("동작 줄이기를 끄면 막을 재생하지 않고 입장 연출이 끝나기를 기다린다", async () => {
    const home = await freshHome();
    const { attachCurtain } = await import("./dim-curtain");
    const curtain = new FakeCurtain();

    attachCurtain(curtain);
    startEntering(home);

    expect(curtain.animations).toHaveLength(0);
    expect(home.entrySnapshot().entry.stage.kind).toBe("arriving");
  });

  it("막이 끝나기 전에 홈이 숨었다가 다시 보이면 막을 다시 재생한다", async () => {
    reducedMotion = true;
    const home = await freshHome();
    const { attachCurtain } = await import("./dim-curtain");
    const curtain = new FakeCurtain();
    const detach = attachCurtain(curtain);
    const leave = startEntering(home);

    detach?.();
    leave();
    await Promise.resolve();
    expect(home.entrySnapshot().entry.stage.kind).toBe("arriving");
    attachCurtain(curtain);
    home.subscribeToHome(() => {});
    curtain.animations.at(-1)?.end();

    expect(curtain.animations).toHaveLength(2);
    await vi.waitFor(() => {
      expect(home.entrySnapshot().entry.stage.kind).toBe("inside");
    });
  });

  it("연출 도중에 동작 줄이기를 켜도 그 연출은 처음 정한 대로 끝나고, 다음 연출부터 막을 쓴다", async () => {
    const home = await freshHome();
    const { attachCurtain } = await import("./dim-curtain");
    const curtain = new FakeCurtain();

    attachCurtain(curtain);
    startEntering(home);
    reducedMotion = true;
    expect(home.entrySnapshot().showDims).toBe(false);
    home.dispatchEntry({ kind: "showEnded" });
    home.trackSelf(frameAt(START));
    home.dispatchEntry({ kind: "exit" });

    expect(home.entrySnapshot().entry.stage.kind).toBe("leaving");
    expect(home.entrySnapshot().showDims).toBe(true);
    expect(curtain.animations).toHaveLength(1);
  });
});
