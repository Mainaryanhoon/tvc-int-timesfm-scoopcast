'use client'

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { IconButton } from './button'

type SnackbarMessage = { id: number; text: string; action?: { label: string; onClick: () => void } }

const SnackbarContext = createContext<(text: string, action?: SnackbarMessage['action']) => void>(() => {})

export function useSnackbar() {
  return useContext(SnackbarContext)
}

export function SnackbarProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<SnackbarMessage | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const show = useCallback((text: string, action?: SnackbarMessage['action']) => {
    if (timer.current) clearTimeout(timer.current)
    setMessage({ id: Date.now(), text, action })
    timer.current = setTimeout(() => setMessage(null), 4500)
  }, [])

  const dismiss = () => {
    if (timer.current) clearTimeout(timer.current)
    setMessage(null)
  }

  return (
    <SnackbarContext.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 md:bottom-6">
        {message && (
          <div
            key={message.id}
            role="status"
            className="md-snackbar pointer-events-auto flex min-h-12 w-full max-w-[560px] items-center gap-2 rounded-lg bg-inverse-surface py-1 pl-4 pr-2 text-body-medium text-inverse-on-surface shadow-elevation-3 md:w-auto md:min-w-[344px]"
          >
            <p className="flex-1 py-2">{message.text}</p>
            {message.action && (
              <button
                type="button"
                onClick={() => {
                  message.action?.onClick()
                  dismiss()
                }}
                className="state-layer h-10 rounded-full px-3 text-label-large text-inverse-primary"
              >
                {message.action.label}
              </button>
            )}
            <IconButton icon="close" label="Dismiss" size="sm" onClick={dismiss} className="text-inverse-on-surface" />
          </div>
        )}
      </div>
    </SnackbarContext.Provider>
  )
}
