"""
PeerCode Arena - User Routes
Handles user registration/login and profile endpoints.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel

from app.models.database import get_db
from app.services.user_service import user_service

router = APIRouter(prefix="/user", tags=["users"])


class UserOnboardRequest(BaseModel):
    nickname: str
    codeforces_handle: str


@router.post("/onboard")
async def onboard_user(
    body: UserOnboardRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Create or update a user by nickname + codeforces handle.
    Validates handle against Codeforces API.
    """
    if not body.nickname.strip():
        raise HTTPException(status_code=400, detail="Nickname cannot be empty")
    if not body.codeforces_handle.strip():
        raise HTTPException(status_code=400, detail="Codeforces handle cannot be empty")
    
    result = await user_service.get_or_create_user(
        db,
        nickname=body.nickname.strip(),
        codeforces_handle=body.codeforces_handle.strip()
    )
    
    if not result["success"]:
        raise HTTPException(status_code=400, detail=result["error"])
    
    return result["user"]


@router.get("/profile/{user_id}")
async def get_profile(
    user_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get user profile with quick stats."""
    profile = await user_service.get_user_profile(db, user_id)
    if not profile:
        raise HTTPException(status_code=404, detail="User not found")
    return profile


@router.get("/validate-handle/{handle}")
async def validate_handle(handle: str):
    """Check if a Codeforces handle is valid."""
    from app.services.codeforces_service import codeforces_service
    data = await codeforces_service.get_user_info(handle)
    if not data:
        return {"valid": False}
    return {"valid": True, "data": data}
