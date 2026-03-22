"""
PeerCode Arena - User Service
Handles user creation and profile management.
"""
import logging
from typing import Optional, Dict, Any
from datetime import datetime

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.models import User, SessionParticipant, Submission
from app.services.codeforces_service import codeforces_service

logger = logging.getLogger(__name__)


class UserService:

    async def get_or_create_user(
        self, db: AsyncSession, nickname: str, codeforces_handle: str
    ) -> Dict[str, Any]:
        """
        Find existing user by handle+nickname or create new one.
        Fetches fresh data from Codeforces API on creation.
        """
        # Check if user exists by codeforces handle
        result = await db.execute(
            select(User).where(User.codeforces_handle == codeforces_handle)
        )
        user = result.scalar_one_or_none()
        
        # Fetch from Codeforces API
        cf_data = await codeforces_service.get_user_info(codeforces_handle)
        
        if not cf_data:
            return {"success": False, "error": f"Codeforces handle '{codeforces_handle}' not found"}
        
        if user:
            # Update existing user profile
            user.nickname = nickname
            user.avatar_url = cf_data.get("avatar_url")
            user.rating = cf_data.get("rating")
            user.rank = cf_data.get("rank")
            await db.commit()
            await db.refresh(user)
        else:
            user = User(
                nickname=nickname,
                codeforces_handle=codeforces_handle,
                avatar_url=cf_data.get("avatar_url"),
                rating=cf_data.get("rating"),
                rank=cf_data.get("rank"),
            )
            db.add(user)
            await db.commit()
            await db.refresh(user)
        
        return {
            "success": True,
            "user": self._serialize_user(user, cf_data)
        }

    async def get_user_profile(
        self, db: AsyncSession, user_id: str
    ) -> Optional[Dict[str, Any]]:
        """Get user profile with quick stats."""
        result = await db.execute(
            select(User).where(User.user_id == user_id)
        )
        user = result.scalar_one_or_none()
        if not user:
            return None
        
        # Quick stats from local DB
        participations_result = await db.execute(
            select(SessionParticipant).where(
                SessionParticipant.user_id == user_id
            )
        )
        participations = participations_result.scalars().all()
        
        submissions_result = await db.execute(
            select(Submission).where(Submission.user_id == user_id)
        )
        submissions = submissions_result.scalars().all()
        
        return {
            "user_id": user.user_id,
            "nickname": user.nickname,
            "codeforces_handle": user.codeforces_handle,
            "avatar_url": user.avatar_url,
            "rating": user.rating,
            "rank": user.rank,
            "quick_stats": {
                "sessions_participated": len(participations),
                "problems_solved_in_sessions": len(submissions),
                "best_rank": None,  # Requires leaderboard computation
                "win_rate": 0,
            }
        }

    def _serialize_user(self, user: User, cf_data: Dict = None) -> Dict:
        return {
            "user_id": user.user_id,
            "nickname": user.nickname,
            "codeforces_handle": user.codeforces_handle,
            "avatar_url": user.avatar_url,
            "rating": user.rating,
            "rank": user.rank,
            "cf_data": cf_data,
        }


user_service = UserService()
