"""
PeerCode Arena - Codeforces API Service
All interactions with the Codeforces public API.
"""
import httpx
import logging
from typing import Optional, Dict, Any, List
from app.config import settings

logger = logging.getLogger(__name__)


class CodeforcesService:
    """
    Wrapper around the Codeforces API.
    Uses async HTTP requests.
    """
    
    BASE_URL = "https://codeforces.com/api"
    
    async def get_user_info(self, handle: str) -> Optional[Dict[str, Any]]:
        """
        Fetch user profile from Codeforces.
        https://codeforces.com/api/user.info?handles=tourist
        """
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                response = await client.get(
                    f"{self.BASE_URL}/user.info",
                    params={"handles": handle}
                )
                data = response.json()
                
                if data.get("status") == "OK" and data.get("result"):
                    user = data["result"][0]
                    return {
                        "handle": user.get("handle"),
                        "avatar_url": user.get("avatar", user.get("titlePhoto", "")),
                        "rating": user.get("rating", 0),
                        "max_rating": user.get("maxRating", 0),
                        "rank": user.get("rank", "unrated"),
                        "max_rank": user.get("maxRank", "unrated"),
                        "contribution": user.get("contribution", 0),
                    }
        except Exception as e:
            logger.error(f"Failed to fetch CF user info for {handle}: {e}")
        return None

    async def get_user_submissions(
        self, handle: str, count: int = 200
    ) -> List[Dict[str, Any]]:
        """
        Fetch recent submissions for a user.
        https://codeforces.com/api/user.status?handle=tourist&count=200
        """
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                response = await client.get(
                    f"{self.BASE_URL}/user.status",
                    params={"handle": handle, "count": count}
                )
                data = response.json()
                
                if data.get("status") == "OK":
                    return data.get("result", [])
        except Exception as e:
            logger.error(f"Failed to fetch submissions for {handle}: {e}")
        return []

    async def get_problem_info(
        self, contest_id: int, problem_index: str
    ) -> Optional[Dict[str, Any]]:
        """
        Fetch problem metadata using contest.standings.
        """
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                response = await client.get(
                    f"{self.BASE_URL}/contest.standings",
                    params={
                        "contestId": contest_id,
                        "from": 1,
                        "count": 1,
                        "showUnofficial": False
                    }
                )
                data = response.json()
                
                if data.get("status") == "OK":
                    problems = data["result"]["problems"]
                    for p in problems:
                        if p.get("index") == problem_index:
                            return {
                                "name": p.get("name"),
                                "rating": p.get("rating"),
                                "tags": p.get("tags", [])
                            }
        except Exception as e:
            logger.error(f"Failed to fetch problem info for {contest_id}/{problem_index}: {e}")
        return None

    async def get_solved_problems_in_session(
        self,
        handle: str,
        session_problems: List[Dict],
        session_start_ts: int
    ) -> List[Dict[str, Any]]:
        """
        Check which session problems a user has solved after session start.
        Returns list of solved problem dicts with solve timestamp.
        """
        submissions = await self.get_user_submissions(handle, count=100)
        
        # Build a set of (contest_id, index) for session problems
        session_problem_keys = {
            (p["contest_id"], p["problem_index"]): p
            for p in session_problems
        }
        
        solved = []
        seen_problems = set()
        
        for sub in submissions:
            if sub.get("verdict") != "OK":
                continue
            
            created_at = sub.get("creationTimeSeconds", 0)
            if created_at < session_start_ts:
                continue  # Solved before session started
            
            problem = sub.get("problem", {})
            key = (problem.get("contestId"), problem.get("index"))
            
            if key in session_problem_keys and key not in seen_problems:
                seen_problems.add(key)
                session_prob = session_problem_keys[key]
                solved.append({
                    "problem_id": session_prob["problem_id"],
                    "cf_submission_id": sub.get("id"),
                    "solved_at_ts": created_at,
                    "contest_id": key[0],
                    "index": key[1]
                })
        
        return solved


# Singleton
codeforces_service = CodeforcesService()
