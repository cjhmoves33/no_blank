import { execFileSync } from "node:child_process";

export function cwdOf(pid) {
  return lsof(["-a", "-d", "cwd", "-p", String(pid), "-Fn"])
    .find((line) => line.startsWith("n"))
    ?.slice(1);
}

export function listeners() {
  const found = [];
  let pid;

  for (const line of lsof(["-nP", "-iTCP", "-sTCP:LISTEN", "-Fpn"])) {
    if (line.startsWith("p")) {
      pid = Number(line.slice(1));
    } else if (line.startsWith("n")) {
      const port = Number(line.slice(line.lastIndexOf(":") + 1));

      if (!found.some((seen) => seen.pid === pid && seen.port === port)) {
        found.push({ pid, port });
      }
    }
  }

  return found;
}

// lsof 는 찾은 것이 없으면 1 로 끝나므로, 실패를 빈 결과로 봅니다.
function lsof(args) {
  try {
    return execFileSync("lsof", args, { encoding: "utf8" }).split("\n");
  } catch {
    return [];
  }
}
