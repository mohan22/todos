from __future__ import annotations

import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from flask import Flask, jsonify, render_template, request


BASE_DIR = Path(__file__).resolve().parent
DATABASE_PATH = BASE_DIR / "todos.db"

app = Flask(__name__)


def get_db_connection() -> sqlite3.Connection:
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def init_db() -> None:
    with get_db_connection() as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS todos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                completed INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            )
            """
        )
        connection.commit()


def row_to_todo(row: sqlite3.Row) -> dict[str, object]:
    return {
        "id": row["id"],
        "title": row["title"],
        "completed": bool(row["completed"]),
        "created_at": row["created_at"],
    }


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/api/todos")
def list_todos():
    with get_db_connection() as connection:
        rows = connection.execute(
            "SELECT id, title, completed, created_at FROM todos ORDER BY id DESC"
        ).fetchall()

    return jsonify([row_to_todo(row) for row in rows])


@app.post("/api/todos")
def create_todo():
    payload = request.get_json(silent=True) or {}
    title = str(payload.get("title", "")).strip()

    if not title:
        return jsonify({"error": "Title is required."}), 400

    created_at = datetime.now(timezone.utc).isoformat()

    with get_db_connection() as connection:
        cursor = connection.execute(
            "INSERT INTO todos (title, completed, created_at) VALUES (?, ?, ?)",
            (title, 0, created_at),
        )
        connection.commit()
        todo_id = cursor.lastrowid
        row = connection.execute(
            "SELECT id, title, completed, created_at FROM todos WHERE id = ?",
            (todo_id,),
        ).fetchone()

    return jsonify(row_to_todo(row)), 201


@app.patch("/api/todos/<int:todo_id>")
def update_todo(todo_id: int):
    payload = request.get_json(silent=True) or {}
    completed = payload.get("completed")

    if not isinstance(completed, bool):
        return jsonify({"error": "Completed must be a boolean."}), 400

    with get_db_connection() as connection:
        cursor = connection.execute(
            "UPDATE todos SET completed = ? WHERE id = ?",
            (int(completed), todo_id),
        )

        if cursor.rowcount == 0:
            return jsonify({"error": "Todo not found."}), 404

        connection.commit()
        row = connection.execute(
            "SELECT id, title, completed, created_at FROM todos WHERE id = ?",
            (todo_id,),
        ).fetchone()

    return jsonify(row_to_todo(row))


@app.delete("/api/todos/<int:todo_id>")
def delete_todo(todo_id: int):
    with get_db_connection() as connection:
        cursor = connection.execute("DELETE FROM todos WHERE id = ?", (todo_id,))

        if cursor.rowcount == 0:
            return jsonify({"error": "Todo not found."}), 404

        connection.commit()

    return jsonify({"status": "deleted"})


init_db()


if __name__ == "__main__":
    app.run(debug=True)
