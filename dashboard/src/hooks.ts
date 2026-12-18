import { useCallback, useEffect, useState } from "react";

interface Polled<T> {
  data: T | null;
  failed: boolean;
  reload: () => void;
}

export function usePolling<T>(
  load: () => Promise<T>,
  everyMs: number,
  key: string,
): Polled<T> {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => {
    setVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    let live = true;
    const refresh = () => {
      load()
        .then((value) => {
          if (live) {
            setData(value);
            setFailed(false);
          }
        })
        .catch(() => {
          if (live) setFailed(true);
        });
    };
    refresh();
    const timer = setInterval(refresh, everyMs);
    return () => {
      live = false;
      clearInterval(timer);
    };
    // load is a new function on every render; key says when it really changes
  }, [key, everyMs, version]);

  return { data, failed, reload };
}

export function useHash(): string {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const update = () => {
      setHash(window.location.hash);
    };
    window.addEventListener("hashchange", update);
    return () => {
      window.removeEventListener("hashchange", update);
    };
  }, []);
  return hash;
}
