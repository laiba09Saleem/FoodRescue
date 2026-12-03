import React from 'react'
import { useAuthState } from '@/hooks/useAuth'

// Re-export AuthContext for use in providers
let AuthContext: React.Context<ReturnType<typeof useAuthState> | undefined>

export function Providers({ children }: { children: React.ReactNode }) {
  const authState = useAuthState()
  
  if (!AuthContext) {
    AuthContext = authState.AuthContext as unknown as React.Context<ReturnType<typeof useAuthState> | undefined>
  }

  return (
    <authState.AuthContext.Provider value={authState}>
      {children}
    </authState.AuthContext.Provider>
  )
}
