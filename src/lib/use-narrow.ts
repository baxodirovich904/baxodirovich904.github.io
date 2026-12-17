"use client";

import { useEffect, useState } from "react";

/** Ekran telefondek tor bo'lsa true (mobil panel faol bo'lgan payt). */
export function useNarrow() {
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 1023px)");
    const update = () => setNarrow(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return narrow;
}
