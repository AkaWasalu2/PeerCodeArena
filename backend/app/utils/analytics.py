"""
PeerCode Arena - Analytics Engine
Computes performance insights from Codeforces submission history.
"""
from typing import List, Dict, Any, Optional
from datetime import datetime
from collections import defaultdict


def compute_tag_analysis(submissions: List[Dict]) -> Dict[str, Any]:
    """
    Analyze tag performance: count solved problems per tag,
    classify into Strong/Moderate/Weak.
    """
    tag_counts = defaultdict(int)
    
    for sub in submissions:
        if sub.get("verdict") == "OK":
            problem = sub.get("problem", {})
            for tag in problem.get("tags", []):
                tag_counts[tag] += 1
    
    if not tag_counts:
        return {"strong": [], "moderate": [], "weak": [], "all": {}}
    
    # Sort by count
    sorted_tags = sorted(tag_counts.items(), key=lambda x: x[1], reverse=True)
    total_tags = len(sorted_tags)
    
    strong = [t for t, _ in sorted_tags[:max(1, total_tags // 3)]]
    weak = [t for t, _ in sorted_tags[max(1, 2 * total_tags // 3):]]
    moderate = [t for t, _ in sorted_tags[max(1, total_tags // 3):max(1, 2 * total_tags // 3)]]
    
    return {
        "strong": strong,
        "moderate": moderate,
        "weak": weak,
        "all": dict(tag_counts)
    }


def compute_difficulty_distribution(submissions: List[Dict]) -> Dict[str, int]:
    """
    Bucket solved problems by rating range.
    """
    buckets = {
        "800-1000": 0,
        "1000-1200": 0,
        "1200-1400": 0,
        "1400-1600": 0,
        "1600-1800": 0,
        "1800-2000": 0,
        "2000+": 0,
    }
    
    solved_ids = set()
    
    for sub in submissions:
        if sub.get("verdict") != "OK":
            continue
        problem = sub.get("problem", {})
        # Deduplicate by contest+index
        pid = f"{problem.get('contestId')}-{problem.get('index')}"
        if pid in solved_ids:
            continue
        solved_ids.add(pid)
        
        rating = problem.get("rating")
        if not rating:
            continue
        
        if rating <= 1000:
            buckets["800-1000"] += 1
        elif rating <= 1200:
            buckets["1000-1200"] += 1
        elif rating <= 1400:
            buckets["1200-1400"] += 1
        elif rating <= 1600:
            buckets["1400-1600"] += 1
        elif rating <= 1800:
            buckets["1600-1800"] += 1
        elif rating <= 2000:
            buckets["1800-2000"] += 1
        else:
            buckets["2000+"] += 1
    
    return buckets


def compute_submission_behavior(submissions: List[Dict]) -> Dict[str, Any]:
    """
    Analyze submission patterns: attempts per problem, wrong answer topics.
    """
    problem_attempts = defaultdict(lambda: {"attempts": 0, "solved": False, "tags": []})
    
    for sub in submissions:
        problem = sub.get("problem", {})
        pid = f"{problem.get('contestId')}-{problem.get('index')}"
        problem_attempts[pid]["attempts"] += 1
        problem_attempts[pid]["tags"] = problem.get("tags", [])
        
        if sub.get("verdict") == "OK":
            problem_attempts[pid]["solved"] = True
    
    solved_problems = [p for p in problem_attempts.values() if p["solved"]]
    avg_attempts = (
        sum(p["attempts"] for p in solved_problems) / len(solved_problems)
        if solved_problems else 0
    )
    
    # Wrong answer topics: tags of problems never solved (attempted but WA heavy)
    wrong_tag_counts = defaultdict(int)
    for pid, data in problem_attempts.items():
        if not data["solved"] and data["attempts"] > 1:
            for tag in data["tags"]:
                wrong_tag_counts[tag] += 1
    
    top_wrong_tags = sorted(wrong_tag_counts.items(), key=lambda x: x[1], reverse=True)[:5]
    
    return {
        "avg_attempts_per_solve": round(avg_attempts, 2),
        "total_problems_attempted": len(problem_attempts),
        "total_solved": len(solved_problems),
        "frequent_wrong_answer_topics": [t for t, _ in top_wrong_tags]
    }


def compute_activity_pattern(submissions: List[Dict]) -> Dict[str, Any]:
    """
    Analyze when the user is most active.
    """
    hour_counts = defaultdict(int)
    weekday_counts = defaultdict(int)
    weekday_names = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
    
    for sub in submissions:
        ts = sub.get("creationTimeSeconds")
        if not ts:
            continue
        dt = datetime.utcfromtimestamp(ts)
        hour_counts[dt.hour] += 1
        weekday_counts[dt.weekday()] += 1
    
    most_active_hour = max(hour_counts, key=hour_counts.get) if hour_counts else 12
    most_active_weekday = max(weekday_counts, key=weekday_counts.get) if weekday_counts else 0
    
    # Build hourly distribution for chart
    hourly_dist = [{"hour": h, "submissions": hour_counts.get(h, 0)} for h in range(24)]
    weekday_dist = [{"day": weekday_names[d], "submissions": weekday_counts.get(d, 0)} for d in range(7)]
    
    hour_label = f"{most_active_hour:02d}:00 - {(most_active_hour+1)%24:02d}:00"
    
    return {
        "most_active_hour": hour_label,
        "most_active_weekday": weekday_names[most_active_weekday],
        "hourly_distribution": hourly_dist,
        "weekday_distribution": weekday_dist
    }


def generate_insights(
    tag_analysis: Dict,
    difficulty_dist: Dict,
    behavior: Dict
) -> Dict[str, Any]:
    """
    Rule-based insight generation.
    """
    strengths = []
    weaknesses = []
    recommendations = []
    
    # Tag-based insights
    if tag_analysis["strong"]:
        top_strong = tag_analysis["strong"][:3]
        strengths.append(f"Strong performance in {', '.join(top_strong)} problems.")
    
    if tag_analysis["weak"]:
        top_weak = tag_analysis["weak"][:3]
        weaknesses.append(f"Low solve rate in {', '.join(top_weak)} topics.")
        recommendations.append(
            f"Practice {top_weak[0]} problems to improve your versatility."
        )
    
    # Difficulty insights
    total_solved = behavior.get("total_solved", 0)
    if total_solved > 0:
        easy_count = difficulty_dist.get("800-1000", 0) + difficulty_dist.get("1000-1200", 0)
        hard_count = difficulty_dist.get("1800-2000", 0) + difficulty_dist.get("2000+", 0)
        
        if easy_count / max(total_solved, 1) > 0.6:
            weaknesses.append("Majority of solved problems are below 1200 rating.")
            recommendations.append("Challenge yourself with 1400–1600 rated problems.")
        elif hard_count / max(total_solved, 1) > 0.3:
            strengths.append("Comfortable solving high-difficulty problems (1800+).")
    
    # Attempt behavior
    avg_attempts = behavior.get("avg_attempts_per_solve", 0)
    if avg_attempts > 3:
        weaknesses.append(f"High average attempts per solve ({avg_attempts:.1f}). Consider reading editorial hints.")
    elif avg_attempts <= 1.5 and total_solved > 10:
        strengths.append("Efficient problem-solving with few wrong submissions.")
    
    if not strengths:
        strengths.append("Keep solving to build your profile and unlock insights.")
    if not recommendations:
        recommendations.append("Participate in more sessions and Codeforces rounds to gather data.")
    
    return {
        "strengths": strengths,
        "weaknesses": weaknesses,
        "recommendations": recommendations
    }


def check_difficulty_balance(problems: List[Dict]) -> Dict[str, Any]:
    """
    Analyze problem set difficulty for session creation balance check.
    """
    ratings = [p.get("rating") for p in problems if p.get("rating")]
    
    if not ratings:
        return {"balanced": True, "warning": None, "distribution": {}}
    
    avg_rating = sum(ratings) / len(ratings)
    
    dist = {
        "easy": len([r for r in ratings if r <= 1200]),
        "medium": len([r for r in ratings if 1200 < r <= 1600]),
        "hard": len([r for r in ratings if r > 1600])
    }
    
    warning = None
    if all(r <= 1000 for r in ratings):
        warning = "All problems are rated below 1000. Consider adding harder problems for a competitive challenge."
    elif all(r >= 1800 for r in ratings):
        warning = "All problems are rated above 1800. Consider adding some easier warm-up problems."
    elif dist["easy"] / len(ratings) > 0.8:
        warning = "Problem set is heavily skewed towards easy problems. A balanced set has a variety of difficulties."
    
    return {
        "balanced": warning is None,
        "warning": warning,
        "avg_rating": round(avg_rating),
        "distribution": dist,
        "ratings": sorted(ratings)
    }
