"""
PeerCode Arena - Problem Parser Utility
Parses Codeforces problem URLs into structured data.
"""
import re
from typing import Optional
from dataclasses import dataclass


@dataclass
class ParsedProblem:
    contest_id: int
    problem_index: str
    problem_url: str


def parse_codeforces_url(url: str) -> Optional[ParsedProblem]:
    """
    Parse a Codeforces problem URL into contest_id and problem_index.
    
    Supports formats:
    - https://codeforces.com/problemset/problem/4/A
    - https://codeforces.com/contest/71/problem/A
    - https://codeforces.com/gym/100002/problem/A
    """
    url = url.strip()
    
    # Format 1: /problemset/problem/{contest_id}/{index}
    match = re.search(r'codeforces\.com/problemset/problem/(\d+)/([A-Za-z0-9]+)', url)
    if match:
        contest_id = int(match.group(1))
        index = match.group(2).upper()
        canonical_url = f"https://codeforces.com/problemset/problem/{contest_id}/{index}"
        return ParsedProblem(contest_id=contest_id, problem_index=index, problem_url=canonical_url)
    
    # Format 2: /contest/{contest_id}/problem/{index}
    match = re.search(r'codeforces\.com/contest/(\d+)/problem/([A-Za-z0-9]+)', url)
    if match:
        contest_id = int(match.group(1))
        index = match.group(2).upper()
        canonical_url = f"https://codeforces.com/problemset/problem/{contest_id}/{index}"
        return ParsedProblem(contest_id=contest_id, problem_index=index, problem_url=canonical_url)
    
    return None


def generate_session_id() -> str:
    """
    Generate a human-readable 6-character session ID.
    Format: AB12CD
    """
    import random
    import string
    chars = string.ascii_uppercase + string.digits
    return ''.join(random.choices(chars, k=6))
