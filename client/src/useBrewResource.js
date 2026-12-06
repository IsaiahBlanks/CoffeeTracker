import { useEffect, useState } from 'react';

function useBrewResource(path, refreshOnRestore = false) {
  const [result, setResult] = useState({ status: 'loading' });
  const [request, setRequest] = useState(0);

  function reload() {
    setResult({ status: 'loading' });
    setRequest((current) => current + 1);
  }

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch(path, { signal: controller.signal });
        if (response.status === 404) {
          if (!controller.signal.aborted) setResult({ status: 'missing' });
          return;
        }
        if (!response.ok) throw new Error('Could not load the requested data');
        const data = await response.json();
        if (!controller.signal.aborted) setResult({ status: 'loaded', data });
      } catch {
        if (!controller.signal.aborted) setResult({ status: 'error' });
      }
    }

    function handlePageShow(event) {
      if (event.persisted) reload();
    }

    load();
    if (refreshOnRestore) window.addEventListener('pageshow', handlePageShow);
    return () => {
      controller.abort();
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [path, refreshOnRestore, request]);

  return [result, reload];
}

export default useBrewResource;
