import { useEffect, useState } from "react";

export function getPath(): string {
  const raw = window.location.hash.replace(/^#/, "");
  if (!raw || !raw.startsWith("/")) return "/";
  return raw;
}

export function navigate(path: string): void {
  if (window.location.hash !== `#${path}`) {
    window.location.hash = path;
  }
}

/** Reads query parameters from the hash route, for example #/check/message?text=hello. */
export function getHashQuery(): URLSearchParams {
  const raw = window.location.hash.replace(/^#/, "");
  const index = raw.indexOf("?");
  return new URLSearchParams(index >= 0 ? raw.slice(index + 1) : "");
}

export function useHashRoute(): string {
  const [path, setPath] = useState<string>(getPath);
  useEffect(() => {
    const onChange = () => setPath(getPath());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return path;
}
