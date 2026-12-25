const API_ORIGIN = parseApiOrigin(process.env.NEXT_PUBLIC_API_URL);

export function apiUrl(path: `/api/${string}`): URL {
  return new URL(path, API_ORIGIN);
}

function parseApiOrigin(raw: string | undefined): string {
  const address = raw || "http://localhost:4000";
  const url = urlOf(address);

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(
      `NEXT_PUBLIC_API_URL must start with http:// or https://, got "${address}"`,
    );
  }

  return url.origin;
}

// URL.canParse 는 Next 16 의 기본 대상(Chrome 111, Safari 16.4)에 없어서, 모듈을 읽는 순간 페이지가 깨집니다.
function urlOf(address: string): URL {
  try {
    return new URL(address);
  } catch {
    throw new Error(
      `NEXT_PUBLIC_API_URL must be a valid URL, got "${address}"`,
    );
  }
}
