"""Flask HTTP boundary. Only records human intent; there are no actuation endpoints."""
import math
import os
from flask import Flask, jsonify, request, send_file
import psycopg
from psycopg.rows import dict_row
from werkzeug.exceptions import HTTPException
from agent_core import run_agent, explain
from agent_tools import PROFILES
from data_generator import SCENARIOS, DATA_PATH, write_csv

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 8192
write_csv()


def inputs(source):
    raw_day = source.get("day", 36)
    day = int(raw_day)
    if isinstance(raw_day, bool) or float(raw_day) != day or not 1 <= day <= 180:
        raise ValueError("Day must be an integer from 1 to 180")
    equipment = source.get("equipment", "refrigerator")
    if equipment not in PROFILES:
        raise ValueError("Unknown equipment")
    rate = float(source.get("rate", 0.15))
    if not math.isfinite(rate) or not 0.01 <= rate <= 2:
        raise ValueError("Electricity rate must be between $0.01 and $2/kWh")
    return day, equipment, rate


@app.after_request
def headers(response):
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.errorhandler(ValueError)
@app.errorhandler(TypeError)
def bad_request(error):
    return jsonify(error=str(error)), 400


@app.errorhandler(Exception)
def server_error(error):
    if isinstance(error, HTTPException):
        return jsonify(error=error.description), error.code
    app.logger.error("Request failed (%s)", type(error).__name__)
    return jsonify(error="Unable to complete the request. Please try again."), 500


@app.get("/api/healthz")
def health():
    return jsonify(status="ok")


@app.get("/api/scenarios")
def scenarios():
    return jsonify(SCENARIOS)


@app.get("/api/simulation")
def simulation():
    return jsonify(run_agent(*inputs(request.args)))


@app.get("/api/dataset")
def dataset():
    return send_file(DATA_PATH, as_attachment=True, download_name="energy_180_days.csv", mimetype="text/csv")


@app.route("/api/decisions", methods=["GET", "POST"])
def decisions():
    with psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row) as conn:
        if request.method == "GET":
            rows = conn.execute("SELECT id, day, equipment, decision, note, created_at, alert_id "
                                "FROM drift_decisions ORDER BY id DESC LIMIT 500").fetchall()
            for row in rows:
                row["created_at"] = row["created_at"].isoformat()
            return jsonify(rows)
        # JSON only: cross-origin HTML forms cannot submit decisions.
        body = request.get_json()
        if not isinstance(body, dict):
            raise ValueError("Expected an object")
        day, equipment, _ = inputs(body)
        action = body.get("decision")
        note = body.get("note", "")
        if action not in ("approve", "defer", "reject"):
            raise ValueError("Decision must be approve, defer, or reject")
        if not isinstance(note, str) or len(note) > 500:
            raise ValueError("Note must be text up to 500 characters")
        result = run_agent(day, equipment)
        if not result["drift"]["drift_flag"]:
            raise ValueError("A sustained-drift warning is required before recording a decision")
        row = conn.execute(
            "INSERT INTO drift_decisions (day,equipment,decision,note,alert_id) "
            "VALUES (%s,%s,%s,%s,%s) RETURNING id,day,equipment,decision,note,created_at,alert_id",
            (day, equipment, action, note.strip(), result["alert_id"])).fetchone()
        row["created_at"] = row["created_at"].isoformat()
        return jsonify(row), 201


@app.post("/api/explanation")
def explanation():
    body = request.get_json()
    if not isinstance(body, dict):
        raise ValueError("Expected an object")
    day, equipment, _ = inputs(body)
    return jsonify(explain(day, equipment))


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)), debug=False)
