"use client";

import { createContext, useContext } from "react";

/** Closes whichever phone sheet a place link was tapped in. */
export const CloseMobileThreadMenuContext = createContext<() => void>(() => undefined);

/** Closes the phone sheet around the sidebar; a no-op on the desktop rail. */
export function useCloseMobileThreadMenu(): () => void {
  return useContext(CloseMobileThreadMenuContext);
}
