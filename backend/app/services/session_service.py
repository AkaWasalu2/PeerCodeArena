"""
PeerCode Arena - Session Service
Core business logic for session lifecycle management.
"""
import logging
from datetime import datetime
from typing import Optional, Dict, Any, List

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from sqlalchemy.orm import selectinload

from app.models.models import (
    Session, User, Problem, SessionParticipant,
    Submission, SessionStatus, ParticipantStatus
)
from app.utils.problem_parser import generate_session_id

logger = logging.getLogger(__name__)


class SessionService:

    async def create_session(
        self,
        db: AsyncSession,
        creator_id: str,
        duration_minutes: int,
        problems: List[Dict]  # [{problem_id, contest_id, index, url, name, rating}]
    ) -> Session:
        """
        Create a new session with problems.
        """
        session_id = generate_session_id()
        
        # Ensure unique session_id
        while await self._session_exists(db, session_id):
            session_id = generate_session_id()
        
        session = Session(
            session_id=session_id,
            creator_id=creator_id,
            duration_minutes=duration_minutes,
            status=SessionStatus.WAITING,
        )
        db.add(session)
        await db.flush()
        
        # Add problems
        for i, p in enumerate(problems):
            problem = Problem(
                session_id=session_id,
                contest_id=p["contest_id"],
                problem_index=p["problem_index"],
                problem_name=p.get("problem_name"),
                problem_rating=p.get("problem_rating"),
                problem_url=p["problem_url"],
                display_order=i,
            )
            db.add(problem)
        
        # Creator is auto-joined
        participant = SessionParticipant(
            session_id=session_id,
            user_id=creator_id,
            status=ParticipantStatus.ACTIVE,
        )
        db.add(participant)
        
        await db.commit()
        await db.refresh(session)
        return session

    async def join_session(
        self, db: AsyncSession, session_id: str, user_id: str
    ) -> Dict[str, Any]:
        """
        Add a user to a session (if room available and session is WAITING).
        """
        session = await self.get_session_with_details(db, session_id)
        
        if not session:
            return {"success": False, "error": "Session not found"}
        
        if session.status != SessionStatus.WAITING:
            return {"success": False, "error": "Session has already started or ended"}
        
        active_participants = [
            p for p in session.participants
            if p.status == ParticipantStatus.ACTIVE
        ]
        
        if len(active_participants) >= 5:
            return {"success": False, "error": "Session is full (max 5 participants)"}
        
        # Check if already joined
        existing = next(
            (p for p in session.participants if p.user_id == user_id), None
        )
        if existing:
            if existing.status == ParticipantStatus.ACTIVE:
                return {"success": True, "session": session}
            else:
                existing.status = ParticipantStatus.ACTIVE
                existing.left_at = None
                await db.commit()
                return {"success": True, "session": session}
        
        participant = SessionParticipant(
            session_id=session_id,
            user_id=user_id,
            status=ParticipantStatus.ACTIVE,
        )
        db.add(participant)
        await db.commit()
        
        return {"success": True, "session": session}

    async def start_session(
        self, db: AsyncSession, session_id: str, user_id: str
    ) -> Dict[str, Any]:
        """
        Start a session (only creator can start).
        """
        session = await self.get_session_with_details(db, session_id)
        
        if not session:
            return {"success": False, "error": "Session not found"}
        
        if session.creator_id != user_id:
            return {"success": False, "error": "Only the host can start the session"}
        
        if session.status != SessionStatus.WAITING:
            return {"success": False, "error": "Session is not in waiting state"}
        
        session.status = SessionStatus.ACTIVE
        session.start_time = datetime.utcnow()
        await db.commit()
        await db.refresh(session)
        
        return {"success": True, "session": session}

    async def leave_session(
        self, db: AsyncSession, session_id: str, user_id: str
    ) -> Dict[str, Any]:
        """
        Mark a user as left from a session.
        """
        result = await db.execute(
            select(SessionParticipant).where(
                and_(
                    SessionParticipant.session_id == session_id,
                    SessionParticipant.user_id == user_id
                )
            )
        )
        participant = result.scalar_one_or_none()
        
        if not participant:
            return {"success": False, "error": "Not a participant"}
        
        participant.status = ParticipantStatus.LEFT
        participant.left_at = datetime.utcnow()
        await db.commit()
        
        # Count solved problems by this user in session
        solved_count = await self._count_user_solved(db, session_id, user_id)
        
        return {"success": True, "solved_count": solved_count}

    async def get_session_with_details(
        self, db: AsyncSession, session_id: str
    ) -> Optional[Session]:
        """
        Load session with all related data.
        """
        result = await db.execute(
            select(Session)
            .options(
                selectinload(Session.problems),
                selectinload(Session.participants).selectinload(SessionParticipant.user),
                selectinload(Session.creator),
            )
            .where(Session.session_id == session_id)
        )
        return result.scalar_one_or_none()

    async def get_leaderboard(
        self, db: AsyncSession, session_id: str
    ) -> List[Dict[str, Any]]:
        """
        Build leaderboard: user -> solved count, rank, last solve time.
        """
        session = await self.get_session_with_details(db, session_id)
        if not session:
            return []
        
        # Get all submissions for this session
        result = await db.execute(
            select(Submission)
            .where(Submission.session_id == session_id)
        )
        submissions = result.scalars().all()
        
        # Map user_id -> {solved_count, problems_solved, last_solve}
        user_stats = {}
        
        for p in session.participants:
            user_stats[p.user_id] = {
                "user_id": p.user_id,
                "nickname": p.user.nickname,
                "codeforces_handle": p.user.codeforces_handle,
                "avatar_url": p.user.avatar_url,
                "rating": p.user.rating,
                "rank_label": p.user.rank,
                "status": p.status.value,
                "solved_count": 0,
                "solved_problems": [],
                "last_solve_time": None,
            }
        
        for sub in submissions:
            uid = sub.user_id
            if uid in user_stats:
                user_stats[uid]["solved_count"] += 1
                user_stats[uid]["solved_problems"].append(sub.problem_id)
                if (user_stats[uid]["last_solve_time"] is None or
                        sub.solved_at > user_stats[uid]["last_solve_time"]):
                    user_stats[uid]["last_solve_time"] = sub.solved_at
        
        # Sort: more solved first, tie-break by earliest last solve
        leaderboard = sorted(
            user_stats.values(),
            key=lambda u: (
                -u["solved_count"],
                u["last_solve_time"] or datetime.max
            )
        )
        
        for rank, entry in enumerate(leaderboard, 1):
            entry["rank"] = rank
            if entry["last_solve_time"]:
                entry["last_solve_time"] = entry["last_solve_time"].isoformat()
        
        return leaderboard

    async def _session_exists(self, db: AsyncSession, session_id: str) -> bool:
        result = await db.execute(
            select(Session).where(Session.session_id == session_id)
        )
        return result.scalar_one_or_none() is not None

    async def _count_user_solved(
        self, db: AsyncSession, session_id: str, user_id: str
    ) -> int:
        result = await db.execute(
            select(Submission).where(
                and_(
                    Submission.session_id == session_id,
                    Submission.user_id == user_id
                )
            )
        )
        return len(result.scalars().all())


session_service = SessionService()
