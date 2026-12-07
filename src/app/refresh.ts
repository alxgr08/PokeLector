// Una petición por recurso; una invalidación durante la carga pide una sola pasada adicional.
export function createRefresh() {
  let pending: Promise<void> | null = null;
  let dirty = false;
  return (load: () => Promise<void>, invalidate = false): Promise<void> => {
    if (pending) {
      dirty ||= invalidate;
      return pending;
    }
    pending = Promise.resolve().then(async () => {
      do {
        dirty = false;
        try { await load(); }
        catch (error) { if (!dirty) throw error; }
      } while (dirty);
    }).finally(() => { pending = null; });
    return pending;
  };
}

// El siguiente turno empieza al terminar el anterior. Sin consultas ocultas ni solapadas.
export function pollVisible(load: () => Promise<unknown>, interval: number, immediate = true) {
  let stopped = false;
  let busy = false;
  let failures = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function schedule() {
    clearTimeout(timer);
    if (!stopped && document.visibilityState === "visible") {
      timer = setTimeout(run, interval * 2 ** Math.min(failures, 2));
    }
  }

  async function run() {
    clearTimeout(timer);
    if (stopped || busy || document.visibilityState !== "visible") return;
    busy = true;
    try { await load(); failures = 0; }
    catch { failures++; }
    finally { busy = false; schedule(); }
  }

  const wake = () => {
    clearTimeout(timer);
    if (document.visibilityState === "visible") void run();
  };
  document.addEventListener("visibilitychange", wake);
  if (immediate) void run();
  else schedule();
  return () => {
    stopped = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", wake);
  };
}
