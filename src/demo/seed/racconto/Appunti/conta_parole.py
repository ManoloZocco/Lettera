"""Conta le parole di ogni capitolo del Tram delle sette."""
from pathlib import Path

OBIETTIVO = 500  # parole al giorno


def conta(cartella: str) -> dict[str, int]:
    """Parole per capitolo, nell'ordine dei file."""
    capitoli = sorted(Path(cartella).glob("*.md"))
    return {c.stem: len(c.read_text(encoding="utf-8").split()) for c in capitoli}


if __name__ == "__main__":
    for nome, parole in conta("Capitoli").items():
        segno = "✓" if parole >= OBIETTIVO else " "
        print(f"{segno} {nome:<16} {parole:>5} parole")
