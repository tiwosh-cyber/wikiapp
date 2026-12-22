"""Applique les migrations idempotentes sur DATABASE_URL.

Uniquement sur une branche Neon DEV/test, jamais la production :
    uv run python -m api.migrations.apply --dev-branch
"""
import os
import sys
from pathlib import Path

import psycopg


def apply(conn: psycopg.Connection) -> list[str]:
    applied = []
    for file in sorted(Path(__file__).parent.glob('*.sql')):
        conn.execute(file.read_text(encoding='utf-8'))
        applied.append(file.name)
    return applied


if __name__ == '__main__':
    if '--dev-branch' not in sys.argv:
        sys.exit('Refus : ajouter --dev-branch pour confirmer une base DEV/test (jamais la production).')
    with psycopg.connect(os.environ['DATABASE_URL']) as conn:
        print('Migrations appliquées :', ', '.join(apply(conn)))
