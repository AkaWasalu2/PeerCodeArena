"""
PeerCode Arena - Session Routes
Handles session CRUD, lobby management, and leaderboard.
"""
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel

from app.models.database import get_db
from app.models.models import SessionStatus, ParticipantStatus
from app.services.session_service import session_service
from app.services.codeforces_service import codeforces_service
from app.services.tracking_service import tracking_service
from app.websocket.socket_manager import socket_manager
from app.utils.problem_parser import parse_codeforces_url
from app.utils.analytics import check_difficulty_balance

router = APIRouter(prefix="/session", tags=["sessions"])


class CreateSessionRequest(BaseModel):
    user_id: str
    duration_minutes: int
    problem_urls: List[str]


class JoinSessionRequest(BaseModel):
    user_id: str


class LeaveSessionRequest(BaseModel):
    user_id: str


class StartSessionRequest(BaseModel):
    user_id: str


@router.post("/create")
async def create_session(
    body: CreateSessionRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Create a new session.
    Parses Codeforces problem URLs, fetches metadata, and stores session.
    """
    if not 10 <= body.duration_minutes <= 300:
        raise HTTPException(
            status_code=400, detail="Duration must be between 10 and 300 minutes"
        )
    
    if not body.problem_urls:
        raise HTTPException(status_code=400, detail="At least one problem is required")
    
    if len(body.problem_urls) > 10:
        raise HTTPException(status_code=400, detail="Maximum 10 problems per session")
    
    # Parse and validate problem URLs
    parsed_problems = []
    seen_keys = set()
    
    for url in body.problem_urls:
        parsed = parse_codeforces_url(url)
        if not parsed:
            raise HTTPException(
                status_code=400, detail=f"Invalid Codeforces URL: {url}"
            )
        
        key = (parsed.contest_id, parsed.problem_index)
        if key in seen_keys:
            continue  # Skip duplicates
        seen_keys.add(key)
        
        # Fetch problem metadata from Codeforces
        meta = await codeforces_service.get_problem_info(
            parsed.contest_id, parsed.problem_index
        )
        
        parsed_problems.append({
            "contest_id": parsed.contest_id,
            "problem_index": parsed.problem_index,
            "problem_url": parsed.problem_url,
            "problem_name": meta.get("name") if meta else f"Problem {parsed.problem_index}",
            "problem_rating": meta.get("rating") if meta else None,
        })
    
    # Difficulty balance check
    balance = check_difficulty_balance(parsed_problems)
    
    session = await session_service.create_session(
        db=db,
        creator_id=body.user_id,
        duration_minutes=body.duration_minutes,
        problems=parsed_problems
    )
    
    return {
        "session_id": session.session_id,
        "creator_id": body.user_id,
        "duration_minutes": body.duration_minutes,
        "problems": parsed_problems,
        "balance_check": balance,
    }


@router.post("/join/{session_id}")
async def join_session(
    session_id: str,
    body: JoinSessionRequest,
    db: AsyncSession = Depends(get_db)
):
    """Join an existing session."""
    result = await session_service.join_session(db, session_id, body.user_id)
    
    if not result["success"]:
        raise HTTPException(status_code=400, detail=result["error"])
    
    # Get session details for response
    session = await session_service.get_session_with_details(db, session_id)
    serialized = _serialize_session(session)
    
    # Broadcast user_joined event
    from sqlalchemy import select
    from app.models.models import User
    user_result = await db.execute(select(User).where(User.user_id == body.user_id))
    user = user_result.scalar_one_or_none()
    
    if user:
        await socket_manager.broadcast(
            session_id,
            "user_joined",
            {
                "user_id": user.user_id,
                "nickname": user.nickname,
                "codeforces_handle": user.codeforces_handle,
                "avatar_url": user.avatar_url,
                "rating": user.rating,
            }
        )
    
    return serialized


@router.post("/start/{session_id}")
async def start_session(
    session_id: str,
    body: StartSessionRequest,
    db: AsyncSession = Depends(get_db)
):
    """Start a session (host only)."""
    result = await session_service.start_session(db, session_id, body.user_id)
    
    if not result["success"]:
        raise HTTPException(status_code=400, detail=result["error"])
    
    # Broadcast session start
    await socket_manager.broadcast(
        session_id,
        "session_start",
        {
            "session_id": session_id,
            "start_time": result["session"].start_time.isoformat(),
            "duration_minutes": result["session"].duration_minutes,
        }
    )
    
    return {"success": True, "session_id": session_id}


@router.post("/leave/{session_id}")
async def leave_session(
    session_id: str,
    body: LeaveSessionRequest,
    db: AsyncSession = Depends(get_db)
):
    """Leave a session."""
    result = await session_service.leave_session(db, session_id, body.user_id)
    
    if not result["success"]:
        raise HTTPException(status_code=400, detail=result["error"])
    
    from sqlalchemy import select
    from app.models.models import User
    user_result = await db.execute(select(User).where(User.user_id == body.user_id))
    user = user_result.scalar_one_or_none()
    
    if user:
        await socket_manager.broadcast(
            session_id,
            "user_left",
            {
                "user_id": body.user_id,
                "nickname": user.nickname,
                "solved_count": result["solved_count"],
                "message": f"{user.nickname} left session — solved {result['solved_count']} problem(s)",
            }
        )
    
    return {"success": True, "solved_count": result["solved_count"]}


@router.get("/{session_id}")
async def get_session(
    session_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get full session details including participants and problems."""
    session = await session_service.get_session_with_details(db, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    return _serialize_session(session)


@router.get("/{session_id}/leaderboard")
async def get_leaderboard(
    session_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get current leaderboard for a session."""
    leaderboard = await session_service.get_leaderboard(db, session_id)
    return {"leaderboard": leaderboard}


def _serialize_session(session) -> dict:
    """Convert SQLAlchemy session model to dict."""
    if not session:
        return {}
    
    participants = []
    for p in session.participants:
        if p.user:
            participants.append({
                "user_id": p.user_id,
                "nickname": p.user.nickname,
                "codeforces_handle": p.user.codeforces_handle,
                "avatar_url": p.user.avatar_url,
                "rating": p.user.rating,
                "rank": p.user.rank,
                "status": p.status.value,
                "is_creator": p.user_id == session.creator_id,
            })
    
    problems = [
        {
            "problem_id": p.problem_id,
            "contest_id": p.contest_id,
            "problem_index": p.problem_index,
            "problem_name": p.problem_name,
            "problem_rating": p.problem_rating,
            "problem_url": p.problem_url,
            "display_order": p.display_order,
        }
        for p in sorted(session.problems, key=lambda x: x.display_order)
    ]
    
    return {
        "session_id": session.session_id,
        "creator_id": session.creator_id,
        "duration_minutes": session.duration_minutes,
        "start_time": session.start_time.isoformat() if session.start_time else None,
        "end_time": session.end_time.isoformat() if session.end_time else None,
        "status": session.status.value,
        "participants": participants,
        "problems": problems,
        "participant_count": len([p for p in participants if p["status"] == "active"]),
    }
