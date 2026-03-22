"""
PeerCode Arena - WebSocket Manager
Manages active WebSocket connections per session and broadcasts events.
"""
import json
import logging
from typing import Dict, List, Set
from fastapi import WebSocket

logger = logging.getLogger(__name__)


class SocketManager:
    """
    In-memory WebSocket connection manager.
    Maintains a registry of connections per session_id.
    
    Events broadcast:
    - user_joined
    - user_left
    - problem_solved
    - timer_update
    - session_start
    - session_end
    - leaderboard_update
    """

    def __init__(self):
        # session_id -> set of WebSocket connections
        self._connections: Dict[str, List[WebSocket]] = {}

    async def connect(self, session_id: str, websocket: WebSocket):
        """Accept and register a new WebSocket connection."""
        await websocket.accept()
        if session_id not in self._connections:
            self._connections[session_id] = []
        self._connections[session_id].append(websocket)
        logger.info(f"WS connected to session {session_id}. Total: {len(self._connections[session_id])}")

    def disconnect(self, session_id: str, websocket: WebSocket):
        """Remove a disconnected WebSocket from the registry."""
        if session_id in self._connections:
            try:
                self._connections[session_id].remove(websocket)
            except ValueError:
                pass
            if not self._connections[session_id]:
                del self._connections[session_id]
        logger.info(f"WS disconnected from session {session_id}")

    async def broadcast(self, session_id: str, event: str, data: dict):
        """
        Broadcast a structured event to all connections in a session.
        Automatically removes dead connections.
        """
        if session_id not in self._connections:
            return
        
        message = json.dumps({"event": event, "data": data})
        dead_connections = []
        
        for websocket in self._connections[session_id]:
            try:
                await websocket.send_text(message)
            except Exception as e:
                logger.warning(f"Failed to send WS message: {e}")
                dead_connections.append(websocket)
        
        # Cleanup dead connections
        for ws in dead_connections:
            self.disconnect(session_id, ws)

    def get_connection_count(self, session_id: str) -> int:
        return len(self._connections.get(session_id, []))


# Singleton instance used across the application
socket_manager = SocketManager()
