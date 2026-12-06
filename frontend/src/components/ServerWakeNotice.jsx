import { useServerWake } from '../hooks/useServerWake';

export default function ServerWakeNotice() {
  const status = useServerWake();
  if (status === 'waking') {
    return (
      <div role="status" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex gap-3 items-start">
        <span className="mt-0.5 inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" aria-hidden="true" />
        <span>Starting the demo server. It runs on free hosting that sleeps when idle, so the first load can take up to a minute.</span>
      </div>
    );
  }
  if (status === 'down') {
    return (
      <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        The demo server is not responding right now. Please try again in a minute.
      </div>
    );
  }
  return null;
}
