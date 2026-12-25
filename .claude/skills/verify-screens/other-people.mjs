// 드라이버가 홈에 함께 있는 다른 사람 역할을 합니다. 사람마다 WebSocket 하나로 server 에 직접 연결합니다.
const ANSWER_TIMEOUT_MS = 5000;
const FACING_CAMERA = 0;

export function createOtherPeople({ apiUrl, webOrigin }) {
  const sockets = new Map();

  async function enter(name, at) {
    const socket = new WebSocket(`${apiUrl.replace(/^http/, "ws")}/api/home`, {
      headers: { Origin: webOrigin },
    });

    await answer(socket, ["welcome"]);
    send(socket, { kind: "enter", name, at, facing: FACING_CAMERA });

    if ((await answer(socket, ["entered", "entryRefused"])) !== "entered") {
      socket.close();
      throw new Error("the server refused the entry: the room is full");
    }

    sockets.set(name, socket);
  }

  function tell(name, message) {
    const socket = sockets.get(name);

    if (!socket) {
      throw new Error(`${name} has not entered: use other-enter first`);
    }

    send(socket, message);
  }

  return {
    enter,
    walk: (name, at) =>
      tell(name, { kind: "moved", at, facing: FACING_CAMERA }),
    say: (name, text) => tell(name, { kind: "say", text }),
    goAway: (name) => tell(name, { kind: "wentAway" }),
    comeBack: (name) => tell(name, { kind: "cameBack" }),
    leave(name) {
      tell(name, { kind: "leave" });
      sockets.get(name).close();
      sockets.delete(name);
    },
    closeAll() {
      for (const socket of sockets.values()) {
        socket.close();
      }
    },
  };
}

function send(socket, message) {
  socket.send(JSON.stringify(message));
}

function answer(socket, kinds) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => finish(reject, new Error(`the server sent no ${kinds.join("/")}`)),
      ANSWER_TIMEOUT_MS,
    );

    function onMessage({ data }) {
      const { kind } = JSON.parse(data);

      if (kinds.includes(kind)) {
        finish(resolve, kind);
      }
    }

    function onClose() {
      finish(reject, new Error("the server closed the connection"));
    }

    function finish(settle, value) {
      clearTimeout(timer);
      socket.removeEventListener("message", onMessage);
      socket.removeEventListener("close", onClose);
      settle(value);
    }

    socket.addEventListener("message", onMessage);
    socket.addEventListener("close", onClose);
  });
}
