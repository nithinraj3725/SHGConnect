import { useCallback, useRef } from 'react';

export function useIdempotencyKey() {
  const pendingRequest = useRef(null);

  const forPayload = useCallback((payload) => {
    const fingerprint = JSON.stringify(payload);
    if (pendingRequest.current?.fingerprint !== fingerprint) {
      if (typeof globalThis.crypto?.randomUUID !== 'function') {
        throw new Error('Secure UUID generation is not available in this browser.');
      }
      pendingRequest.current = {
        fingerprint,
        key: globalThis.crypto.randomUUID(),
      };
    }
    return pendingRequest.current.key;
  }, []);

  const reset = useCallback(() => {
    pendingRequest.current = null;
  }, []);

  return [forPayload, reset];
}
