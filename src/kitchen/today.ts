import { useEffect, useState } from 'react';
import { eveningOf } from '../domain/mix/choose';

/** Which evening it is. An app that stays open overnight finds out when it comes back to the front. */
export function useEvening(): number {
  const [day, setDay] = useState(() => eveningOf(Date.now()));
  useEffect(() => {
    const look = () => { if (document.visibilityState === 'visible') setDay(eveningOf(Date.now())); };
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, []);
  return day;
}
