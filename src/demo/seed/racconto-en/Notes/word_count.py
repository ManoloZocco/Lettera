"""Counts the words in each chapter of The Seven O'Clock Tram."""
from pathlib import Path

GOAL = 500  # words a day


def count(folder: str) -> dict[str, int]:
    """Words per chapter, in file order."""
    chapters = sorted(Path(folder).glob("*.md"))
    return {c.stem: len(c.read_text(encoding="utf-8").split()) for c in chapters}


if __name__ == "__main__":
    for name, words in count("Chapters").items():
        mark = "✓" if words >= GOAL else " "
        print(f"{mark} {name:<16} {words:>5} words")
