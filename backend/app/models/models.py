"""
PeerCode Arena - SQLAlchemy ORM Models
Defines all database tables with proper relationships.
"""
from datetime import datetime
from typing import Optional
import uuid

from sqlalchemy import (
    Column, String, Integer, DateTime, ForeignKey,
    Boolean, Text, Float, Enum as SAEnum
)
from sqlalchemy.ext.asyncio import AsyncAttrs
from sqlalchemy.orm import DeclarativeBase, relationship
import enum


class Base(AsyncAttrs, DeclarativeBase):
    pass


class SessionStatus(str, enum.Enum):
    WAITING = "waiting"
    ACTIVE = "active"
    ENDED = "ended"


class ParticipantStatus(str, enum.Enum):
    ACTIVE = "active"
    LEFT = "left"


def gen_uuid():
    return str(uuid.uuid4())


class User(Base):
    """
    Minimal user model - no passwords, identified by codeforces handle + nickname.
    """
    __tablename__ = "users"

    user_id = Column(String, primary_key=True, default=gen_uuid)
    nickname = Column(String(50), nullable=False)
    codeforces_handle = Column(String(100), nullable=False)
    avatar_url = Column(String(500), nullable=True)
    rating = Column(Integer, nullable=True)
    rank = Column(String(50), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    sessions_created = relationship("Session", back_populates="creator", foreign_keys="Session.creator_id")
    participations = relationship("SessionParticipant", back_populates="user")
    submissions = relationship("Submission", back_populates="user")
    stats_cache = relationship("UserStatsCache", back_populates="user", uselist=False)


class Session(Base):
    """
    A competitive coding session with a timer and set of problems.
    """
    __tablename__ = "sessions"

    session_id = Column(String, primary_key=True)  # Human-readable: AB12CD
    creator_id = Column(String, ForeignKey("users.user_id"), nullable=False)
    duration_minutes = Column(Integer, nullable=False)
    start_time = Column(DateTime, nullable=True)
    end_time = Column(DateTime, nullable=True)
    status = Column(SAEnum(SessionStatus), default=SessionStatus.WAITING)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    creator = relationship("User", back_populates="sessions_created", foreign_keys=[creator_id])
    problems = relationship("Problem", back_populates="session", cascade="all, delete-orphan")
    participants = relationship("SessionParticipant", back_populates="session", cascade="all, delete-orphan")


class Problem(Base):
    """
    A Codeforces problem linked to a session.
    """
    __tablename__ = "problems"

    problem_id = Column(String, primary_key=True, default=gen_uuid)
    session_id = Column(String, ForeignKey("sessions.session_id"), nullable=False)
    contest_id = Column(Integer, nullable=False)
    problem_index = Column(String(10), nullable=False)  # A, B, C, etc.
    problem_name = Column(String(200), nullable=True)
    problem_rating = Column(Integer, nullable=True)
    problem_url = Column(String(500), nullable=False)
    display_order = Column(Integer, default=0)

    # Relationships
    session = relationship("Session", back_populates="problems")
    submissions = relationship("Submission", back_populates="problem")


class SessionParticipant(Base):
    """
    Junction table tracking who is in a session and their status.
    """
    __tablename__ = "session_participants"

    id = Column(String, primary_key=True, default=gen_uuid)
    session_id = Column(String, ForeignKey("sessions.session_id"), nullable=False)
    user_id = Column(String, ForeignKey("users.user_id"), nullable=False)
    status = Column(SAEnum(ParticipantStatus), default=ParticipantStatus.ACTIVE)
    joined_at = Column(DateTime, default=datetime.utcnow)
    left_at = Column(DateTime, nullable=True)

    # Relationships
    session = relationship("Session", back_populates="participants")
    user = relationship("User", back_populates="participations")


class Submission(Base):
    """
    Tracks solved problems in a session (only accepted verdicts are stored).
    """
    __tablename__ = "submissions"

    submission_id = Column(String, primary_key=True, default=gen_uuid)
    user_id = Column(String, ForeignKey("users.user_id"), nullable=False)
    problem_id = Column(String, ForeignKey("problems.problem_id"), nullable=False)
    session_id = Column(String, ForeignKey("sessions.session_id"), nullable=False)
    cf_submission_id = Column(Integer, nullable=True)  # Codeforces submission ID
    solved_at = Column(DateTime, default=datetime.utcnow)
    time_to_solve_seconds = Column(Integer, nullable=True)  # Seconds from session start

    # Relationships
    user = relationship("User", back_populates="submissions")
    problem = relationship("Problem", back_populates="submissions")


class UserStatsCache(Base):
    """
    Caches Codeforces API statistics to reduce API calls.
    """
    __tablename__ = "user_stats_cache"

    user_id = Column(String, ForeignKey("users.user_id"), primary_key=True)
    stats_json = Column(Text, nullable=True)  # JSON blob of computed stats
    last_updated = Column(DateTime, nullable=True)

    # Relationships
    user = relationship("User", back_populates="stats_cache")
