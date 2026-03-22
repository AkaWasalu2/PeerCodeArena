# PeerCode Arena

> A collaborative competitive programming session platform with real-time Codeforces tracking, analytics, and performance insights.

![Tech Stack](https://img.shields.io/badge/FastAPI-0.111-009688?style=flat&logo=fastapi)
![React](https://img.shields.io/badge/React-18.3-61DAFB?style=flat&logo=react)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?style=flat&logo=postgresql)
![WebSockets](https://img.shields.io/badge/WebSockets-Real--time-7c3aed?style=flat)

---

<p>
  <img src="./pa1.png" alt="Peercode Arena 1" width="40%" style="margin-right: 1%;" />
  <img src="./pa2.png" alt="Peercode Arena 2" width="40%" />
</p>
<p>
  <img src="./pa3.png" alt="Peercode Arena 2" width="40%" />
  <img src="./pa4.png" alt="Peercode Arena 2" width="40%" />
</p>
</p>
<p>
  <img src="./pa5.png" alt="Peercode Arena 2" width="40%" />
  <img src="./pa6.png" alt="Peercode Arena 2" width="40%" />
</p>
---

## Overview

PeerCode Arena lets developers create private timed sessions where participants solve Codeforces problems individually. The platform automatically tracks submissions using the Codeforces API and provides a real-time competitive leaderboard, analytics, and performance insights.

**Key Concept**: Users solve problems directly on Codeforces. PeerCode Arena polls the CF API every 15 seconds and broadcasts solve events via WebSocket to all session participants.

---

## Database Schema

```
Users          → user_id, nickname, codeforces_handle, avatar_url, rating, rank
Sessions       → session_id (6-char), creator_id, duration_minutes, start/end_time, status
Problems       → problem_id, session_id, contest_id, problem_index, name, rating, url
SessionParticipants → session_id, user_id, status (active/left), joined_at
Submissions    → submission_id, user_id, problem_id, session_id, solved_at, time_to_solve
UserStatsCache → user_id, stats_json, last_updated
```

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/user/onboard` | Create/update user, validates CF handle |
| `GET`  | `/user/profile/{user_id}` | Profile + quick stats |
| `GET`  | `/user/validate-handle/{handle}` | CF handle validation |
| `POST` | `/session/create` | Create session with problems |
| `POST` | `/session/join/{session_id}` | Join session |
| `POST` | `/session/start/{session_id}` | Start session (host only) |
| `POST` | `/session/leave/{session_id}` | Leave session |
| `GET`  | `/session/{session_id}` | Session details |
| `GET`  | `/session/{session_id}/leaderboard` | Current leaderboard |
| `GET`  | `/stats/user/{user_id}` | Full analytics (cached 1hr) |
| `GET`  | `/stats/session/{session_id}/heatmap` | User×Problem heatmap |
| `WS`   | `/ws/session/{session_id}` | Real-time session events |

### WebSocket Events

```json
{ "event": "user_joined",    "data": { "user_id", "nickname", ... } }
{ "event": "user_left",      "data": { "user_id", "solved_count", ... } }
{ "event": "problem_solved", "data": { "user_id", "problem_id", "problem_index", ... } }
{ "event": "session_start",  "data": { "session_id", "start_time", ... } }
{ "event": "session_end",    "data": { "session_id" } }
```

---

## Features

### Core
- **Session Management**: Create sessions with up to 10 Codeforces problems, 10–300 minute duration
- **Real-time Leaderboard**: WebSocket-powered, updates on every solve event
- **Auto-tracking**: Background service polls Codeforces API every 15s, records solved problems
- **Problem Grid**: User × Problem matrix showing solve status
- **Session ID**: Human-readable 6-character codes (AB12CD)
- **5-person limit**: Clean lobby system with waitlist awareness

### Analytics Engine
- **Tag Analysis**: Count solved problems per tag, classify Strong/Moderate/Weak
- **Difficulty Distribution**: Bucket by 200-rating intervals
- **Submission Behavior**: Avg attempts per solve, wrong-answer topics
- **Activity Patterns**: Most active hour/weekday from submission timestamps
- **Rule-based Insights**: Auto-generated strengths, weaknesses, recommendations
- **Stats Caching**: 1-hour TTL to minimize CF API calls

### Advanced Features
- **Difficulty Balance Check**: Warns if problem set is heavily skewed before session start
- **Problem Suggestions**: Recommends CF problems in weak tags at appropriate difficulty
- **Session Heatmap**: User × Problem grid with fastest-solver highlighting
- **Live Event Feed**: Real-time solve notifications in arena view

---

## Quick Start

### With Docker Compose

```bash
git clone <repo>
cd peercode-arena
docker-compose up --build
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:8000
- API Docs: http://localhost:8000/docs

### Manual Setup

**Backend**
```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Create PostgreSQL database
createdb peercode_arena

# Copy and edit env
cp .env.example .env

uvicorn app.main:app --reload --port 8000
```

**Frontend**
```bash
cd frontend
npm install
npm run dev
```

---