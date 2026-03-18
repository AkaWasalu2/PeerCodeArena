"""
PeerCode Arena - Main Application
FastAPI app with WebSocket support, background tracking, and modular routing.
"""
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.models.database import create_tables
from app.routes import user_routes, session_routes, stats_routes
from app.websocket.socket_manager import socket_manager
from app.services.tracking_service import tracking_service

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Application lifecycle manager.
    - Creates DB tables on startup
    - Starts background tracking service
    - Graceful shutdown
    """
    logger.info("Starting PeerCode Arena API...")
    
    # Initialize database
    await create_tables()
    logger.info("Database tables initialized")
    
    # Start background Codeforces polling
    await tracking_service.start()
    logger.info("Codeforces tracking service started")
    
    yield  # Application runs here
    
    # Shutdown
    await tracking_service.stop()
    logger.info("PeerCode Arena API shutdown complete")


app = FastAPI(
    title="PeerCode Arena API",
    description="Competitive programming session platform with real-time tracking",
    version=settings.APP_VERSION,
    lifespan=lifespan,
)

# CORS for frontend dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS + ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- API Routes ---
app.include_router(user_routes.router)
app.include_router(session_routes.router)
app.include_router(stats_routes.router)


# --- WebSocket Endpoint ---
@app.websocket("/ws/session/{session_id}")
async def websocket_endpoint(websocket: WebSocket, session_id: str):
    """
    WebSocket connection for a live session.
    Clients receive real-time events:
    - user_joined, user_left
    - problem_solved
    - timer_update
    - session_start, session_end
    """
    await socket_manager.connect(session_id, websocket)
    logger.info(f"WebSocket connected: session={session_id}")
    
    try:
        while True:
            # Keep connection alive; events are pushed from backend
            data = await websocket.receive_text()
            # Client can send pings or metadata if needed
            logger.debug(f"WS message from session {session_id}: {data}")
    except WebSocketDisconnect:
        socket_manager.disconnect(session_id, websocket)
        logger.info(f"WebSocket disconnected: session={session_id}")


@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {
        "status": "healthy",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
    }


@app.get("/")
async def root():
    return {
        "message": "PeerCode Arena API",
        "docs": "/docs",
        "version": settings.APP_VERSION,
    }
