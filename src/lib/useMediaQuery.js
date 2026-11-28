import { useEffect, useState } from 'react';

export default function useMediaQuery(query) {
  const [matches, setMatches] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(query).matches,
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia(query);
    const updateMatches = (event) => setMatches(event.matches);
    setMatches(mediaQuery.matches);
    if (mediaQuery.addEventListener) mediaQuery.addEventListener('change', updateMatches);
    else mediaQuery.addListener(updateMatches);
    return () => {
      if (mediaQuery.removeEventListener) mediaQuery.removeEventListener('change', updateMatches);
      else mediaQuery.removeListener(updateMatches);
    };
  }, [query]);

  return matches;
}
