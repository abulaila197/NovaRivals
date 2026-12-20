/**
 * Drop finder (Dec 20): counts the app's screen updates (React commits) for the Admin frame meter. React tells a
 * developer-tools hook after each commit; outside development there is none, so a tiny one is set here before React
 * loads (index.js imports this first). It only adds 1 to a number; nothing else is read or kept. In development the
 * real tools' hook is wrapped instead.
 */
type Hook = { onCommitFiberRoot?: (...a: unknown[]) => void; [k: string]: unknown };
const g = globalThis as unknown as { __REACT_DEVTOOLS_GLOBAL_HOOK__?: Hook; __nrCommits?: number };
g.__nrCommits = 0;
try {
  const old = g.__REACT_DEVTOOLS_GLOBAL_HOOK__;
  if (old) {
    const prev = old.onCommitFiberRoot;
    old.onCommitFiberRoot = (...a: unknown[]) => { g.__nrCommits = (g.__nrCommits ?? 0) + 1; if (prev) prev.apply(old, a); };
  } else {
    let id = 0;
    g.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
      supportsFiber: true,
      isDisabled: false,
      renderers: new Map(),
      inject: () => { id += 1; return id; },
      checkDCE: () => {},
      onCommitFiberRoot: () => { g.__nrCommits = (g.__nrCommits ?? 0) + 1; },
      onCommitFiberUnmount: () => {},
      onPostCommitFiberRoot: () => {},
      setStrictMode: () => {},
    };
  }
} catch {
  // no counting: the meter shows 0
}
export const commitCount = () => g.__nrCommits ?? 0;
