import { useEffect, useRef, useCallback, useState } from 'react'

/**
 * Custom hook for WebSocket connection to a session.
 * Handles reconnection and event dispatching.
 */
export function useSessionSocket(sessionId, handlers = {}) {
  const wsRef = useRef(null)
  const [connected, setConnected] = useState(false)
  const handlersRef = useRef(handlers)
  
  // Keep handlers ref fresh
  useEffect(() => {
    handlersRef.current = handlers
  }, [handlers])

  const connect = useCallback(() => {
    if (!sessionId) return
    
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const wsUrl = `${protocol}//${window.location.host}/ws/session/${sessionId}`
    
    const ws = new WebSocket(wsUrl)
    wsRef.current = ws

    ws.onopen = () => {
      console.log(`[WS] Connected to session ${sessionId}`)
      setConnected(true)
    }

    ws.onmessage = (event) => {
      try {
        const { event: eventName, data } = JSON.parse(event.data)
        const handler = handlersRef.current[eventName]
        if (handler) handler(data)
      } catch (e) {
        console.error('[WS] Failed to parse message:', e)
      }
    }

    ws.onclose = () => {
      console.log(`[WS] Disconnected from session ${sessionId}`)
      setConnected(false)
      // Reconnect after 3s if component still mounted
      setTimeout(() => {
        if (wsRef.current === ws) {
          connect()
        }
      }, 3000)
    }

    ws.onerror = (err) => {
      console.error('[WS] Error:', err)
    }

    return ws
  }, [sessionId])

  useEffect(() => {
    const ws = connect()
    return () => {
      if (wsRef.current) {
        wsRef.current.onclose = null // Prevent reconnect on unmount
        wsRef.current.close()
        wsRef.current = null
      }
    }
  }, [connect])

  const send = useCallback((data) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data))
    }
  }, [])

  return { connected, send }
}
