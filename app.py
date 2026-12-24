import sqlite3
from flask import Flask, g, jsonify, request, render_template

DB = "notes.db"
app = Flask(__name__)
FIELDS = {"x", "y", "w", "h", "z", "color", "content", "style", "parent_id"}


def db():
    if "db" not in g:
        g.db = sqlite3.connect(DB)
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys=ON")
    return g.db


@app.teardown_appcontext
def close_db(_):
    conn = g.pop("db", None)
    if conn:
        conn.close()


def init_db():
    c = sqlite3.connect(DB)
    c.executescript("""
    CREATE TABLE IF NOT EXISTS boards(
        id INTEGER PRIMARY KEY,
        parent_id INTEGER REFERENCES boards(id) ON DELETE CASCADE,
        title TEXT NOT NULL DEFAULT 'Untitled');
    CREATE TABLE IF NOT EXISTS cards(
        id INTEGER PRIMARY KEY,
        board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
        type TEXT NOT NULL,
        x REAL DEFAULT 0, y REAL DEFAULT 0, w REAL DEFAULT 220, h REAL,
        z INTEGER DEFAULT 0,
        color TEXT DEFAULT '',
        content TEXT DEFAULT '',
        ref_board_id INTEGER REFERENCES boards(id) ON DELETE CASCADE);
    INSERT OR IGNORE INTO boards(id, parent_id, title) SELECT 1, NULL, 'Home' WHERE NOT EXISTS (SELECT 1 FROM boards);
    """)
    cols = [r[1] for r in c.execute("PRAGMA table_info(cards)")]
    if "style" not in cols:
        c.execute("ALTER TABLE cards ADD COLUMN style TEXT DEFAULT ''")
    if "parent_id" not in cols:   # a card that lives inside a column card; y is then its order in the column
        c.execute("ALTER TABLE cards ADD COLUMN parent_id INTEGER")
    c.commit()
    c.close()


@app.route("/")
def index():
    return render_template("index.html")


@app.get("/api/board/<int:bid>")
def get_board(bid):
    board = db().execute("SELECT * FROM boards WHERE id=?", (bid,)).fetchone()
    if not board:
        return jsonify(error="Board not found"), 404
    path, cur = [], board
    while cur:
        path.insert(0, {"id": cur["id"], "title": cur["title"]})
        cur = db().execute("SELECT * FROM boards WHERE id=?", (cur["parent_id"],)).fetchone() if cur["parent_id"] else None
    cards = [dict(r) for r in db().execute(
        """SELECT c.*, (SELECT COUNT(*) FROM cards k WHERE k.board_id=c.ref_board_id AND k.type!='arrow') AS n
           FROM cards c WHERE c.board_id=? ORDER BY c.z, c.id""", (bid,))]
    return jsonify(board=dict(board), path=path, cards=cards)


@app.post("/api/cards")
def add_card():
    d, conn = request.get_json(), db()
    ref = None
    if d["type"] == "board":
        ref = conn.execute("INSERT INTO boards(parent_id, title) VALUES (?,?)",
                           (d["board_id"], d.get("content") or "New board")).lastrowid
    cur = conn.execute(
        "INSERT INTO cards(id,board_id,type,x,y,w,h,z,color,content,style,ref_board_id,parent_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
        (d.get("id"), d["board_id"], d["type"], d.get("x", 0), d.get("y", 0), d.get("w", 220), d.get("h"),
         d.get("z", 0), d.get("color", ""), d.get("content", ""), d.get("style", ""), ref, d.get("parent_id")))
    conn.commit()
    return jsonify(dict(conn.execute("SELECT * FROM cards WHERE id=?", (cur.lastrowid,)).fetchone()))


@app.patch("/api/cards/<int:cid>")
def patch_card(cid):
    conn = db()
    d = {k: v for k, v in request.get_json().items() if k in FIELDS}
    card = conn.execute("SELECT * FROM cards WHERE id=?", (cid,)).fetchone()
    if not card:
        return jsonify(error="Card not found"), 404
    if d:
        sets = ", ".join(f"{k}=?" for k in d)
        conn.execute(f"UPDATE cards SET {sets} WHERE id=?", (*d.values(), cid))
        if card["type"] == "board" and "content" in d:
            conn.execute("UPDATE boards SET title=? WHERE id=?", (d["content"] or "Untitled", card["ref_board_id"]))
        conn.commit()
    return jsonify(ok=True)


@app.delete("/api/cards/<int:cid>")
def delete_card(cid):
    conn = db()
    card = conn.execute("SELECT * FROM cards WHERE id=?", (cid,)).fetchone()
    if card:
        doomed = [card] + conn.execute("SELECT * FROM cards WHERE parent_id=?", (cid,)).fetchall()   # a column takes its cards with it
        for c in doomed:
            if c["ref_board_id"]:  # cascades to nested boards and their cards
                conn.execute("DELETE FROM boards WHERE id=?", (c["ref_board_id"],))
            conn.execute("DELETE FROM cards WHERE id=?", (c["id"],))
        conn.commit()
    return jsonify(ok=True)


@app.get("/api/projects")
def list_projects():
    rows = db().execute("""SELECT b.id, b.title,
        (SELECT COUNT(*) FROM cards c WHERE c.board_id=b.id AND c.type!='arrow') AS n
        FROM boards b WHERE b.parent_id IS NULL ORDER BY b.id""")
    return jsonify([dict(r) for r in rows])


@app.post("/api/projects")
def add_project():
    title = ((request.get_json(silent=True) or {}).get("title") or "").strip() or "Untitled project"
    conn = db()
    bid = conn.execute("INSERT INTO boards(parent_id, title) VALUES (NULL, ?)", (title,)).lastrowid
    conn.commit()
    return jsonify(id=bid, title=title, n=0)


@app.patch("/api/boards/<int:bid>")
def rename_board(bid):
    title = ((request.get_json(silent=True) or {}).get("title") or "").strip() or "Untitled"
    conn = db()
    conn.execute("UPDATE boards SET title=? WHERE id=?", (title, bid))
    conn.execute("UPDATE cards SET content=? WHERE ref_board_id=? AND type='board'", (title, bid))
    conn.commit()
    return jsonify(ok=True, title=title)


@app.delete("/api/boards/<int:bid>")
def delete_project(bid):
    conn = db()
    conn.execute("DELETE FROM boards WHERE id=? AND parent_id IS NULL", (bid,))
    conn.commit()
    return jsonify(ok=True)


@app.get("/api/projects/<int:bid>/export")
def export_project(bid):
    conn = db()
    root = conn.execute("SELECT * FROM boards WHERE id=?", (bid,)).fetchone()
    if not root:
        return jsonify(error="Project not found"), 404
    boards, queue = [], [root]
    while queue:
        b = queue.pop(0)
        boards.append({"id": b["id"], "parent_id": b["parent_id"], "title": b["title"]})
        queue += conn.execute("SELECT * FROM boards WHERE parent_id=?", (b["id"],)).fetchall()
    ids = [b["id"] for b in boards]
    marks = ",".join("?" * len(ids))
    cards = [dict(r) for r in conn.execute(f"SELECT * FROM cards WHERE board_id IN ({marks}) ORDER BY z, id", ids)]
    return jsonify(format="notecanvas-project", version=1, root=bid, title=root["title"], boards=boards, cards=cards)


@app.post("/api/projects/import")
def import_project():
    import json
    d = request.get_json(silent=True) or {}
    if d.get("format") != "notecanvas-project" or not isinstance(d.get("boards"), list):
        return jsonify(error="Not a Notecanvas project file"), 400
    conn = db()
    bmap, cmap = {}, {}
    root = d.get("root")
    for b in d["boards"]:
        parent = None if b["id"] == root or b.get("parent_id") is None else bmap.get(b["parent_id"])
        bmap[b["id"]] = conn.execute("INSERT INTO boards(parent_id, title) VALUES (?,?)",
                                     (parent, b.get("title") or "Untitled")).lastrowid
    rows = [c for c in d.get("cards", []) if c.get("board_id") in bmap]
    for c in rows:
        cur = conn.execute(
            "INSERT INTO cards(board_id,type,x,y,w,h,z,color,content,style,ref_board_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            (bmap[c["board_id"]], c["type"], c.get("x", 0), c.get("y", 0), c.get("w", 220), c.get("h"), c.get("z", 0),
             c.get("color", ""), c.get("content", ""), c.get("style", ""), bmap.get(c.get("ref_board_id"))))
        cmap[c["id"]] = cur.lastrowid
    for c in rows:   # cards inside columns and arrows reference other cards by id, so remap them once all ids exist
        if c.get("parent_id") in cmap:
            conn.execute("UPDATE cards SET parent_id=? WHERE id=?", (cmap[c["parent_id"]], cmap[c["id"]]))
        if c["type"] != "arrow":
            continue
        try:
            a = json.loads(c["content"])
            for end in ("a", "b"):
                if isinstance(a.get(end), dict) and a[end].get("card") is not None:
                    a[end]["card"] = cmap.get(a[end]["card"])
            conn.execute("UPDATE cards SET content=? WHERE id=?", (json.dumps(a), cmap[c["id"]]))
        except (ValueError, TypeError, AttributeError):
            pass
    conn.commit()
    new = bmap[root] if root in bmap else next(iter(bmap.values()))
    n = conn.execute("SELECT COUNT(*) FROM cards WHERE board_id=? AND type!='arrow'", (new,)).fetchone()[0]
    return jsonify(id=new, title=conn.execute("SELECT title FROM boards WHERE id=?", (new,)).fetchone()[0], n=n)


init_db()
if __name__ == "__main__":
    app.run(host="0.0.0.0", debug=False, port=5000)
