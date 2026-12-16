import { createContext, useContext } from 'react'

/** Opens the source panel and highlights a line. */
export const JumpContext = createContext<(line: number) => void>(() => {})
export const useJump = () => useContext(JumpContext)
