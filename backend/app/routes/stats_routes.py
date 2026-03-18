"""
PeerCode Arena - Statistics Routes
Analytics and performance insights endpoints.
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.database import get_db
from app.services.stats_service import stats_service
from app.utils.analytics import check_difficulty_balance
from typing import List

router = APIRouter(prefix="/stats", tags=["statistics"])


@router.get("/user/{user_id}")
async def get_user_statistics(
    user_id: str,
    force_refresh: bool = Query(False),
    db: AsyncSession = Depends(get_db)
):
    """
    Get full statistics and analytics for a user.
    Results are cached for 1 hour unless force_refresh=true.
    """
    stats = await stats_service.get_user_statistics(db, user_id, force_refresh)
    if not stats:
        raise HTTPException(status_code=404, detail="User not found")
    return stats


@router.get("/session/{session_id}/heatmap")
async def get_session_heatmap(
    session_id: str,
    db: AsyncSession = Depends(get_db)
):
    """
    Generate a heatmap of users vs problems with solve times.
    Used for session performance visualization.
    """
    from sqlalchemy import select
    from app.models.models import Submission, Session, Problem, SessionParticipant
    from sqlalchemy.orm import selectinload

    # Get session details
    result = await db.execute(
        select(Session)
        .options(
            selectinload(Session.problems),
            selectinload(Session.participants).selectinload(SessionParticipant.user),
        )
        .where(Session.session_id == session_id)
    )
    session = result.scalar_one_or_none()
    
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    # Get all submissions
    sub_result = await db.execute(
        select(Submission).where(Submission.session_id == session_id)
    )
    submissions = sub_result.scalars().all()
    
    # Build heatmap matrix
    problems = sorted(session.problems, key=lambda p: p.display_order)
    participants = session.participants
    
    heatmap = []
    fastest_solves = {}  # problem_id -> min time_to_solve
    
    for p in problems:
        for sub in submissions:
            if sub.problem_id == p.problem_id:
                if p.problem_id not in fastest_solves:
                    fastest_solves[p.problem_id] = sub.time_to_solve_seconds
                else:
                    fastest_solves[p.problem_id] = min(
                        fastest_solves[p.problem_id],
                        sub.time_to_solve_seconds or float('inf')
                    )
    
    for participant in participants:
        user = participant.user
        if not user:
            continue
        
        row = {
            "user_id": user.user_id,
            "nickname": user.nickname,
            "avatar_url": user.avatar_url,
            "problems": {}
        }
        
        for p in problems:
            # Find submission for this user + problem
            solve = next(
                (s for s in submissions
                 if s.user_id == user.user_id and s.problem_id == p.problem_id),
                None
            )
            
            if solve:
                is_fastest = (
                    solve.problem_id in fastest_solves and
                    solve.time_to_solve_seconds == fastest_solves[solve.problem_id]
                )
                row["problems"][p.problem_id] = {
                    "solved": True,
                    "time_to_solve_seconds": solve.time_to_solve_seconds,
                    "is_fastest": is_fastest,
                }
            else:
                row["problems"][p.problem_id] = {
                    "solved": False,
                    "time_to_solve_seconds": None,
                    "is_fastest": False,
                }
        
        heatmap.append(row)
    
    return {
        "session_id": session_id,
        "problems": [
            {
                "problem_id": p.problem_id,
                "problem_index": p.problem_index,
                "problem_name": p.problem_name,
                "problem_rating": p.problem_rating,
            }
            for p in problems
        ],
        "heatmap": heatmap,
    }


@router.post("/difficulty-check")
async def check_difficulty(body: dict):
    """
    Check difficulty balance of a problem set before session creation.
    """
    problems = body.get("problems", [])
    result = check_difficulty_balance(problems)
    return result
