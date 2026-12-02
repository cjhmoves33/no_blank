const LAST_NAME_KEY = "no-blank:last-name";

/** 브라우저 설정으로 저장소가 막혀 있으면 localStorage 에 닿기만 해도 예외가 나므로, 그때는 기억하지 않습니다. */
export function lastName(): string {
  try {
    return localStorage.getItem(LAST_NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

export function rememberName(name: string): void {
  try {
    localStorage.setItem(LAST_NAME_KEY, name);
  } catch {
    return;
  }
}
