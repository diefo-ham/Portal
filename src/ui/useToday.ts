import { useEffect, useState } from "react";
import { dayNumber } from "../core/schedule";

/** Today's local day number; a tab left open overnight catches up when seen. */
export function useToday(): number {
  const [today, setToday] = useState(() => dayNumber(Date.now()));
  useEffect(() => {
    const check = () => setToday(dayNumber(Date.now()));
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, []);
  return today;
}
