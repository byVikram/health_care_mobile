import { createContext, useContext } from 'react'

/** False while the animated splash is still on screen; screens mount behind it, so system sheets must wait for true. */
const AppReadyContext = createContext(true)

export const AppReadyProvider = AppReadyContext.Provider
export const useAppReady = () => useContext(AppReadyContext)
