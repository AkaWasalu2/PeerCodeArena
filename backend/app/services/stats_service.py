"""
PeerCode Arena - Statistics Service
Computes and caches user performance analytics.
"""
import json
import logging
from datetime import datetime
from typing import Dict, Any, List

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func

from app.models.models import User, Session, SessionParticipant, Submission, UserStatsCache
from app.models.models import SessionStatus
from app.services.codeforces_service import codeforces_service
from app.utils.analytics import (
    compute_tag_analysis,
    compute_difficulty_distribution,
    compute_submission_behavior,
    compute_activity_pattern,
    generate_insights,
    check_difficulty_balance,
)

logger = logging.getLogger(__name__)

CACHE_TTL_HOURS = 1  # Refresh cache every hour


class StatsService:

    async def get_user_statistics(
        self, db: AsyncSession, user_id: str, force_refresh: bool = False
    ) -> Dict[str, Any]:
        """
        Get full statistics for a user.
        Uses cache if fresh; otherwise recomputes from Codeforces API.
        """
        user_result = await db.execute(
            select(User).where(User.user_id == user_id)
        )
        user = user_result.scalar_one_or_none()
        if not user:
            return {}
        
        # Check cache
        cache_result = await db.execute(
            select(UserStatsCache).where(UserStatsCache.user_id == user_id)
        )
        cache = cache_result.scalar_one_or_none()
        
        if not force_refresh and cache and cache.last_updated:
            age_hours = (datetime.utcnow() - cache.last_updated).total_seconds() / 3600
            if age_hours < CACHE_TTL_HOURS and cache.stats_json:
                return json.loads(cache.stats_json)
        
        # Compute fresh stats
        stats = await self._compute_statistics(db, user)
        
        # Save to cache
        if not cache:
            cache = UserStatsCache(user_id=user_id)
            db.add(cache)
        
        cache.stats_json = json.dumps(stats, default=str)
        cache.last_updated = datetime.utcnow()
        await db.commit()
        
        return stats

    async def _compute_statistics(
        self, db: AsyncSession, user: User
    ) -> Dict[str, Any]:
        """Compute full statistics from Codeforces API + local DB."""
        # Fetch all submissions from Codeforces
        cf_submissions = await codeforces_service.get_user_submissions(
            user.codeforces_handle, count=1000
        )
        
        # Compute Codeforces analytics
        tag_analysis = compute_tag_analysis(cf_submissions)
        difficulty_dist = compute_difficulty_distribution(cf_submissions)
        behavior = compute_submission_behavior(cf_submissions)
        activity = compute_activity_pattern(cf_submissions)
        insights = generate_insights(tag_analysis, difficulty_dist, behavior)
        
        # Compute session performance from local DB
        session_perf = await self._compute_session_performance(db, user.user_id)
        
        # Problem suggestions based on weak areas
        suggestions = await self._generate_suggestions(
            user, tag_analysis, difficulty_dist
        )
        
        return {
            "user": {
                "user_id": user.user_id,
                "nickname": user.nickname,
                "codeforces_handle": user.codeforces_handle,
                "avatar_url": user.avatar_url,
                "rating": user.rating,
                "rank": user.rank,
            },
            "problem_solving_profile": {
                "total_problems_solved": behavior["total_solved"],
                "total_attempted": behavior["total_problems_attempted"],
                "avg_difficulty": self._compute_avg_difficulty(cf_submissions),
                "hardest_problem_solved": self._find_hardest(cf_submissions),
            },
            "tag_analysis": tag_analysis,
            "difficulty_distribution": difficulty_dist,
            "submission_behavior": behavior,
            "activity_pattern": activity,
            "session_performance": session_perf,
            "insights": insights,
            "suggestions": suggestions,
        }

    async def _compute_session_performance(
        self, db: AsyncSession, user_id: str
    ) -> Dict[str, Any]:
        """Compute session-based performance metrics."""
        # Get all sessions user participated in
        result = await db.execute(
            select(SessionParticipant).where(
                SessionParticipant.user_id == user_id
            )
        )
        participations = result.scalars().all()
        
        total_sessions = len(participations)
        if total_sessions == 0:
            return {
                "sessions_played": 0,
                "problems_solved_in_sessions": 0,
                "avg_rank": None,
                "best_rank": None,
                "win_rate": 0,
            }
        
        # Get all submissions in sessions
        result = await db.execute(
            select(Submission).where(Submission.user_id == user_id)
        )
        submissions = result.scalars().all()
        
        return {
            "sessions_played": total_sessions,
            "problems_solved_in_sessions": len(submissions),
            "avg_rank": None,  # Would require full leaderboard computation
            "best_rank": None,
            "win_rate": 0,  # Requires cross-session leaderboard data
        }

    def _compute_avg_difficulty(self, submissions: List[Dict]) -> float:
        """Average rating of solved problems."""
        ratings = []
        seen = set()
        for sub in submissions:
            if sub.get("verdict") != "OK":
                continue
            p = sub.get("problem", {})
            pid = f"{p.get('contestId')}-{p.get('index')}"
            if pid not in seen and p.get("rating"):
                seen.add(pid)
                ratings.append(p["rating"])
        return round(sum(ratings) / len(ratings), 0) if ratings else 0

    def _find_hardest(self, submissions: List[Dict]) -> Dict:
        """Find the highest-rated problem solved."""
        hardest = {"rating": 0, "name": "None", "contest_id": None, "index": None}
        seen = set()
        for sub in submissions:
            if sub.get("verdict") != "OK":
                continue
            p = sub.get("problem", {})
            pid = f"{p.get('contestId')}-{p.get('index')}"
            if pid not in seen and p.get("rating", 0) > hardest["rating"]:
                seen.add(pid)
                hardest = {
                    "rating": p.get("rating", 0),
                    "name": p.get("name", "Unknown"),
                    "contest_id": p.get("contestId"),
                    "index": p.get("index"),
                }
        return hardest

    async def _generate_suggestions(
        self, user: User, tag_analysis: Dict, difficulty_dist: Dict
    ) -> List[Dict]:
        """
        Generate problem suggestions based on weak areas.
        Suggests problems slightly above current level in weak topics.
        """
        suggestions = []
        weak_tags = tag_analysis.get("weak", [])[:3]
        user_rating = user.rating or 1200
        
        # Target rating: slightly above current rating
        target_min = max(800, user_rating - 200)
        target_max = user_rating + 200
        
        for tag in weak_tags:
            suggestions.append({
                "tag": tag,
                "message": f"Practice {tag} problems",
                "difficulty_range": f"{target_min}–{target_max}",
                "cf_url": f"https://codeforces.com/problemset?tags={tag.replace(' ', '+')}&order=BY_RATING_ASC",
            })
        
        return suggestions


stats_service = StatsService()
