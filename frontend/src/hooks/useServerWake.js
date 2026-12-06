import { useEffect, useState } from 'react';
import api from '../api/axios';

// The demo API runs on free hosting that sleeps when idle; the first request
// can take up to a minute. Ping /health and report 'waking' if it is slow.
export function useServerWake() {
  const [status, setStatus] = useState('checking');

  useEffect(() => {
    let done = false;
    const slow = setTimeout(() => !done && setStatus('waking'), 2500);
    const ping = async (attempt = 0) => {
      try {
        await api.get('/health', { timeout: 70000 });
        done = true;
        setStatus('ready');
      } catch {
        if (attempt < 2) ping(attempt + 1);
        else {
          done = true;
          setStatus('down');
        }
      }
    };
    ping();
    return () => {
      done = true;
      clearTimeout(slow);
    };
  }, []);

  return status;
}
