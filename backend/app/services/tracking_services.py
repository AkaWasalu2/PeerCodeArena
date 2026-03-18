"""
PeerCode Arena - Tracking Service
Background worker that polls Codeforces API every 15 seconds
to detect solved problems during active sessions.
"""
import asyncio
import logging
from datetime import datetime
from typing import List, Dict

from sqlalchemy import select, and_
from sqlalchemy.orm import selectinload

from app.models.models import (
    Session, SessionParticipant, Problem, Submission,
    SessionStatus, ParticipantStatus, User
)
from app.models.database import AsyncSessionLocal
from app.services.codeforces_service import codeforces_service
from app.websocket.socket_manager import socket_manager

logger = logging.getLogger(__name__)


class TrackingService:
    """
    Background polling service.
    For each active session, checks all participants' Codeforces submissions.
    """

    def __init__(self):
        self._running = False
        self._task = None

    async def start(self):
        """Start the background polling loop."""
        self._running = True
        self._task = asyncio.create_task(self._polling_loop())
        logger.info("Tracking service started")

    async def stop(self):
        """Stop the background polling loop."""
        self._running = False
        if self._task:
            self._task.cancel()
        logger.info("Tracking service stopped")

    async def _polling_loop(self):
        """Main loop: runs every CF_POLL_INTERVAL seconds."""
        while self._running:
            try:
                await self._poll_active_sessions()
            except Exception as e:
                logger.error(f"Polling loop error: {e}")
            await asyncio.sleep(15)  # Poll every 15 seconds

    async def _poll_active_sessions(self):
        """Find all active sessions and track submissions."""
        async with AsyncSessionLocal() as db:
            result = await db.execute(
                select(Session)
                .options(
                    selectinload(Session.problems),
                    selectinload(Session.participants).selectinload(SessionParticipant.user),
                )
                .where(Session.status == SessionStatus.ACTIVE)
            )
            active_sessions = result.scalars().all()
        
        for session in active_sessions:
            try:
                await self._check_session_end(session)
                await self._track_session(session)
            except Exception as e:
                logger.error(f"Error tracking session {session.session_id}: {e}")

    async def _check_session_end(self, session: Session):
        """Auto-end session if timer has expired."""
        if not session.start_time:
            return
        
        elapsed = (datetime.utcnow() - session.start_time).total_seconds() / 60
        if elapsed >= session.duration_minutes:
            async with AsyncSessionLocal() as db:
                # Re-fetch to update
                result = await db.execute(
                    select(Session).where(Session.session_id == session.session_id)
                )
                s = result.scalar_one_or_none()
                if s and s.status == SessionStatus.ACTIVE:
                    s.status = SessionStatus.ENDED
                    s.end_time = datetime.utcnow()
                    await db.commit()
                    
                    await socket_manager.broadcast(
                        session.session_id,
                        "session_end",
                        {"session_id": session.session_id, "message": "Session time has ended!"}
                    )
                    logger.info(f"Session {session.session_id} auto-ended")

    async def _track_session(self, session: Session):
        """Check submissions for all active participants in a session."""
        if not session.start_time:
            return
        
        session_start_ts = int(session.start_time.timestamp())
        
        # Build problem lookup for this session
        session_problems = [
            {
                "problem_id": p.problem_id,
                "contest_id": p.contest_id,
                "problem_index": p.problem_index,
            }
            for p in session.problems
        ]
        
        active_participants = [
            p for p in session.participants
            if p.status == ParticipantStatus.ACTIVE
        ]
        
        for participant in active_participants:
            await self._check_participant(
                session, participant.user, session_problems, session_start_ts
            )

    async def _check_participant(
        self,
        session: Session,
        user: User,
        session_problems: List[Dict],
        session_start_ts: int
    ):
        """
        Check if a participant has solved new session problems on Codeforces.
        """
        solved = await codeforces_service.get_solved_problems_in_session(
            handle=user.codeforces_handle,
            session_problems=session_problems,
            session_start_ts=session_start_ts
        )
        
        if not solved:
            return
        
        async with AsyncSessionLocal() as db:
            for solve in solved:
                # Check if already recorded
                existing = await db.execute(
                    select(Submission).where(
                        and_(
                            Submission.user_id == user.user_id,
                            Submission.problem_id == solve["problem_id"],
                            Submission.session_id == session.session_id,
                        )
                    )
                )
                if existing.scalar_one_or_none():
                    continue  # Already recorded
                
                # Calculate time to solve
                time_to_solve = solve["solved_at_ts"] - session_start_ts
                
                submission = Submission(
                    user_id=user.user_id,
                    problem_id=solve["problem_id"],
                    session_id=session.session_id,
                    cf_submission_id=solve.get("cf_submission_id"),
                    solved_at=datetime.utcfromtimestamp(solve["solved_at_ts"]),
                    time_to_solve_seconds=max(0, time_to_solve),
                )
                db.add(submission)
                await db.commit()
                
                # Get problem info for broadcast
                problem = next(
                    (p for p in session.problems if p.problem_id == solve["problem_id"]),
                    None
                )
                
                # Broadcast to all session participants
                await socket_manager.broadcast(
                    session.session_id,
                    "problem_solved",
                    {
                        "user_id": user.user_id,
                        "nickname": user.nickname,
                        "avatar_url": user.avatar_url,
                        "problem_id": solve["problem_id"],
                        "problem_name": problem.problem_name if problem else "Unknown",
                        "problem_index": solve["index"],
                        "time_to_solve_seconds": max(0, time_to_solve),
                    }
                )
                
                logger.info(
                    f"[{session.session_id}] {user.nickname} solved "
                    f"{solve['index']} in {time_to_solve}s"
                )


tracking_service = TrackingService()
