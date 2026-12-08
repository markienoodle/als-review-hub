import { useEffect, useState } from 'react';

const read = () => (location.hash.replace(/^#\/?/, '') || '').split('/').filter(Boolean).map(decodeURIComponent);

export function useRoute() {
  const [r, setR] = useState(read);
  useEffect(() => {
    const f = () => { setR(read()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return r;
}

export const href = (...parts) => '#/' + parts.map((p) => encodeURIComponent(p)).join('/');
export const go = (...parts) => { location.hash = '/' + parts.map((p) => encodeURIComponent(p)).join('/'); };
