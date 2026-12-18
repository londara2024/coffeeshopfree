"""Generates backend/docs/: an HTML guide to every controller and the files related to it.

The facts (endpoints, methods, queries, which file uses which, line counts) are read from the Java
source every time, so the pages stay correct after code changes. The explanations come from
backend_files.py.   Run:  python docs/tools/build_backend_docs.py
"""
import html
import os
import re
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from svg import Svg, arrow, label  # noqa: E402
from backend_files import FILES, PIPELINE, CONTROLLERS  # noqa: E402

PROJECT = os.path.normpath(os.path.join(HERE, "..", ".."))
BACKEND = os.path.join(PROJECT, "backend")
SRC = os.path.join(BACKEND, "src", "main", "java", "com", "morningbean")
OUT = os.path.join(BACKEND, "docs")
ORDER = list(CONTROLLERS)
esc = html.escape

# ============================================================== read the code

def load():
    files = {}
    for dp, _, fs in os.walk(SRC):
        for f in fs:
            if f.endswith(".java"):
                p = os.path.join(dp, f)
                rel = os.path.relpath(p, SRC).replace("\\", "/")
                with open(p, encoding="utf-8") as fh:
                    src = fh.read()
                files[f[:-5]] = dict(name=f[:-5], rel=rel, src=src, lines=src.count("\n") + 1)
    names = set(files)
    for n, f in files.items():
        body = re.sub(r"^import .*$", "", f["src"], flags=re.M)
        body = re.sub(r'"""[\s\S]*?"""', '""', body)
        body = re.sub(r'"(?:\\.|[^"\\\n])*"', '""', body)
        body = re.sub(r"/\*[\s\S]*?\*/", "", body)
        body = re.sub(r"//[^\n]*", "", body)
        f["code"] = body
        f["refs"] = sorted(m for m in names if m != n and re.search(r"(?<![\w.])%s\b" % m, body))
        f["layer"] = layer_of(f)
    for f in files.values():
        f["used_by"] = sorted(n for n, g in files.items() if f["name"] in g["refs"])
    return files


def layer_of(f):
    rel, src = f["rel"], f["src"]
    parts = rel.split("/")
    if len(parts) == 3 and parts[1] in ("controller", "service", "dto", "repository", "event"):
        return {"controller": "Controller", "service": "Service", "dto": "DTO",
                "repository": "Repository", "event": "Event"}[parts[1]]
    if parts[0] == "domain":
        return "Entity" if "@Entity" in src else "Enum"
    if parts[0] in ("common", "security", "config"):
        return "Shared"
    return "Other"


LAYERS = ["Controller", "Service", "DTO", "Repository", "Event", "Entity", "Enum", "Shared"]
LAYER_INFO = {
    "Controller": ("controller/", "Receives the HTTP request, checks the JSON shape (@Valid), calls a service, returns the answer. No business rules."),
    "Service": ("service/", "The business rules: checks, calculations, transactions, locks. Throws ApiException when something is wrong."),
    "DTO": ("dto/", "Java records that describe the JSON going in and out, with validation annotations. Entities are never sent directly."),
    "Repository": ("repository/", "Spring Data interfaces that read and write the database. Queries are written as method names or @Query."),
    "Event": ("event/", "Messages published inside a transaction and handled after commit."),
    "Entity": ("domain/", "JPA classes mapped to database tables (one class = one table)."),
    "Enum": ("domain/", "Fixed lists of values stored as text in the database."),
    "Shared": ("common/ security/ config/", "Helpers used by many features: errors, mapping, input rules, time, security, settings."),
}
LAYER_COLOUR = {"Controller": "#6b3e1e", "Service": "#c8792f", "DTO": "#1d5fa8", "Repository": "#1f7a4d",
                "Event": "#6b3fa0", "Entity": "#14532d", "Enum": "#6f6257", "Shared": "#8a5a00"}
STOP = ("common/", "security/", "config/", "seed/")


def related(files, ctrl):
    seen, stack = {ctrl}, [ctrl]
    while stack:
        for r in files[stack.pop()]["refs"]:
            if r in seen or r == "MorningBeanApplication":
                continue
            seen.add(r)
            if not files[r]["rel"].startswith(STOP):
                stack.append(r)
    return seen


def why_here(files, name, group, ctrl):
    """Which files of this controller's group use `name` (shortest explanation of why it is related)."""
    if name == ctrl:
        return "the controller itself"
    users = [u for u in files[name]["used_by"] if u in group]
    users.sort(key=lambda u: (LAYERS.index(files[u]["layer"]) if files[u]["layer"] in LAYERS else 9, u))
    return ", ".join(users[:4]) + (" …" if len(users) > 4 else "")


# ---------------------------------------------------------- code facts per file

def fields(f):
    return dict((m.group(2), m.group(1)) for m in re.finditer(r"private final ([\w<>]+) (\w+);", f["src"]))


def endpoints(f):
    src = f["src"]
    base = re.search(r'@RequestMapping\("([^"]*)"\)', src)
    base = base.group(1) if base else ""
    flds = fields(f)
    out = []
    for m in re.finditer(r"@(Get|Post|Put|Patch|Delete)Mapping(?:\(([^)]*)\))?", src):
        verb = m.group(1).upper()
        args = m.group(2) or ""
        pm = re.search(r'(?:path\s*=\s*|value\s*=\s*)?"([^"]*)"', args)
        path = re.sub(r":\\\\d\+", "", pm.group(1) if pm else "")
        sig = re.search(r"public [\w.<>\[\], ]+? (\w+)\(", src[m.end():])
        jm = sig.group(1) if sig else "?"
        start = m.end() + sig.end()
        body = src[start:src.find("\n    }", start)]
        between = src[max(0, src.rfind("\n\n", 0, m.start())):m.end() + sig.start()]
        status = re.search(r"HttpStatus\.(\w+)", between)
        summary = re.search(r'summary = "([^"]*)"', src[max(0, m.start() - 900):m.start()].split("@Operation")[-1]) \
            if "@Operation" in src[max(0, m.start() - 900):m.start()] else None
        calls = [f"{flds.get(c.group(1), c.group(1))}.{c.group(2)}()" for c in re.finditer(r"\b(\w+)\.(\w+)\(", body)
                 if c.group(1) in flds]
        if "CurrentUser" in body:
            calls.insert(0, "CurrentUser." + re.search(r"CurrentUser\.(\w+)", body).group(1) + "()")
        out.append(dict(verb=verb, path=base + path, java=jm, status=(status.group(1) if status else "OK"),
                        summary=summary.group(1) if summary else "", calls=calls))
    return out


def members(f):
    src, layer = f["src"], f["layer"]
    if layer == "DTO":
        return [m.group(1) for m in re.finditer(r"record (\w+)\(", src)]
    if layer == "Repository":
        names = []
        for m in re.finditer(r"^\s{4}(?!@|return|default)[\w<>\[\], ?]+?\s(\w+)\(", src, flags=re.M):
            if m.group(1) not in names:
                names.append(m.group(1))
        return names
    if layer == "Enum":
        m = re.search(r"enum \w+ \{([^};]*)", src)
        return [v.strip() for v in m.group(1).split(",") if v.strip()] if m else []
    if layer == "Entity":
        t = re.search(r'@Table\(name = "(\w+)"', src)
        return ["table " + t.group(1)] if t else []
    out = []
    for m in re.finditer(r"^    (?:@\w+(?:\([^)]*\))?\s+)*public (?:static )?(?:final )?[\w.<>\[\], ?]+? (\w+)\(", src, flags=re.M):
        if m.group(1) != f["name"] and m.group(1) not in out:
            out.append(m.group(1))
    return out


def tables(files, group):
    return sorted(m for n in group for m in members(files[n]) if files[n]["layer"] == "Entity")


# ============================================================== diagram

def dep_diagram(files, ctrl, group):
    cols = [("DTO", "DTOs (JSON shapes)"), ("Controller", "Controller"), ("Service", "Services"),
            ("Repository", "Repositories"), ("Entity", "Entities → tables")]
    col_items = {k: sorted((n for n in group if files[n]["layer"] == k),
                           key=lambda n: (files[n]["rel"].split("/")[0] != CONTROLLERS[ctrl]["folder"], n)) for k, _ in cols}
    if ctrl in col_items["Service"]:
        col_items["Service"].remove(ctrl)
    bw, bh, gap, colgap = 178, 34, 12, 66
    xs = {k: 16 + i * (bw + colgap) for i, (k, _) in enumerate(cols)}
    rows = max(len(v) for v in col_items.values())
    h = 56 + rows * (bh + gap) + 10
    w = 16 + len(cols) * (bw + colgap) - colgap + 56  # room for same-column arcs
    svg = Svg("dep-" + ctrl)
    pos = {}
    for k, title in cols:
        items = col_items[k]
        top = 56 + (rows - len(items)) * (bh + gap) / 2 if k == "Controller" else 56
        svg.text(xs[k] + bw / 2, 26, title, 13, 700, LAYER_COLOUR[k])
        svg.text(xs[k] + bw / 2, 42, f"{len(items)} file{'s' if len(items) != 1 else ''}", 11, 400, "#6f6257")
        for i, n in enumerate(items):
            y = top + i * (bh + gap)
            pos[n] = (xs[k], y)
    own = CONTROLLERS[ctrl]["folder"]

    def edge(a, b, colour):
        ax, ay = pos[a]
        bx, by = pos[b]
        if ax == bx:  # same column: arc on the right
            x = ax + bw
            y1, y2 = ay + bh / 2, by + bh / 2
            svg.add(f'<path d="M{x},{y1:.1f} C{x + 40},{y1:.1f} {x + 40},{y2:.1f} {x + 3},{y2:.1f}" fill="none" '
                    f'stroke="{colour}" stroke-width="1.2" opacity="0.7" marker-end="{svg.marker(colour)}"/>')
            return
        if bx < ax:
            x1, x2 = ax, bx + bw
        else:
            x1, x2 = ax + bw, bx
        y1, y2 = ay + bh / 2, by + bh / 2
        mx = (x1 + x2) / 2
        svg.add(f'<path d="M{x1},{y1:.1f} C{mx},{y1:.1f} {mx},{y2:.1f} {x2 + (3 if bx < ax else -3)},{y2:.1f}" fill="none" '
                f'stroke="{colour}" stroke-width="1.2" opacity="0.75" marker-end="{svg.marker(colour)}"/>')

    for a in pos:
        for b in files[a]["refs"]:
            if b not in pos or a == b:
                continue
            la, lb = files[a]["layer"], files[b]["layer"]
            ok = ((la == "Controller" and lb in ("Service", "DTO")) or (la == "Service" and lb in ("Service", "Repository"))
                  or (la == "Repository" and lb == "Entity") or (la == "Entity" and lb == "Entity"))
            if ok:
                edge(a, b, LAYER_COLOUR[lb] if lb != "Entity" else "#1f7a4d")
    for n, (x, y) in pos.items():
        f = files[n]
        other = f["rel"].split("/")[0] != own and f["layer"] != "Entity"
        fill = {"Controller": "#6b3e1e"}.get(f["layer"], "#ffffff")
        stroke = LAYER_COLOUR[f["layer"]]
        dash = ' stroke-dasharray="5 3"' if other else ""
        svg.add(f'<rect x="{x}" y="{y:.1f}" width="{bw}" height="{bh}" rx="8" fill="{fill}" stroke="{stroke}" '
                f'stroke-width="1.5"{dash}/>')
        tcol = "#ffffff" if f["layer"] == "Controller" else "#2b2118"
        svg.text(x + bw / 2, y + 15, n if len(n) <= 26 else n[:25] + "…", 12, 700, tcol)
        sub = f["rel"].rsplit("/", 1)[0] + "/"
        svg.text(x + bw / 2, y + 28, sub, 10, 400, "#f3e8dc" if f["layer"] == "Controller" else "#6f6257")
    return svg.render(w, h, f"Files used by {ctrl}", min_w=900)


# ============================================================== HTML

CSS_EXTRA = """
.chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0 4px; }
.chip { border: 1.5px solid; border-radius: 999px; padding: 3px 12px; font-size: 13px; font-weight: 600; background: #fff; }
.chip b { font-size: 15px; margin-right: 4px; }
.big { font-size: 34px; font-weight: 800; color: var(--brand); line-height: 1; }
.stat { display: inline-block; background: var(--bg); border: 1px solid var(--line); border-radius: 10px; padding: 12px 18px; margin: 0 10px 10px 0; min-width: 150px; }
.stat small { display: block; color: var(--muted); font-size: 12px; margin-top: 4px; }
td.file { font-family: ui-monospace, Consolas, monospace; font-size: 12.5px; white-space: nowrap; }
td.file b { font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; font-size: 14px; display: block; }
td.num { text-align: right; color: var(--muted); white-space: nowrap; }
.mem { margin-top: 4px; font-size: 12px; color: var(--muted); }
.mem code { font-size: 11.5px; }
.why-here { font-size: 12px; color: var(--muted); margin-top: 3px; }
.layer-h { display: flex; align-items: center; gap: 10px; }
.layer-h i { width: 12px; height: 12px; border-radius: 3px; display: inline-block; }
ol.walk { padding-left: 0; list-style: none; counter-reset: w; }
ol.walk li { counter-increment: w; position: relative; padding: 7px 10px 7px 44px; border-left: 2px solid var(--line); margin-left: 14px; }
ol.walk li::before { content: counter(w); position: absolute; left: -14px; top: 6px; width: 26px; height: 26px; border-radius: 50%;
  background: var(--brand); color: #fff; font-size: 12px; font-weight: 700; display: flex; align-items: center; justify-content: center; }
ol.walk li b { color: var(--brand); }
.bar { height: 18px; border-radius: 4px; display: inline-block; vertical-align: middle; }
"""


def nav(prefix, active):
    links = [f'<a href="{prefix}index.html"{" class=\"active\"" if active == "index" else ""}>Overview</a>',
             f'<a href="{prefix}index.html#layers">How the layers work</a>',
             f'<a href="{prefix}index.html#pipeline">Every request passes …</a>',
             '<div class="group">Controllers</div>']
    for i, c in enumerate(ORDER, 1):
        links.append(f'<a href="{prefix}controllers/{c}.html"{" class=\"active\"" if active == c else ""}>{i}. {c}</a>')
    links += ['<div class="group">Reference</div>',
              f'<a href="{prefix}files.html"{" class=\"active\"" if active == "files" else ""}>All files A–Z</a>',
              f'<a href="{prefix}../../docs/controllers/index.html">Deep-logic diagrams →</a>']
    return ('<nav><h1>☕ Morning Bean backend</h1><div class="sub">Controllers &amp; their files</div>'
            + "\n".join(links) + "</nav>")


def page(prefix, active, title, body):
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)} – Morning Bean backend</title>
<link rel="stylesheet" href="{prefix}assets/style.css">
</head>
<body>
<div class="layout">
{nav(prefix, active)}
<main>
{body}
</main>
</div>
</body>
</html>
"""


def chips(files, group):
    out = []
    for L in LAYERS:
        n = sum(1 for g in group if files[g]["layer"] == L)
        if n:
            out.append(f'<span class="chip" style="border-color:{LAYER_COLOUR[L]};color:{LAYER_COLOUR[L]}"><b>{n}</b>{L}</span>')
    return '<div class="chips">' + "".join(out) + "</div>"


def file_row(files, n, group, ctrl, show_why=True):
    f = files[n]
    mem = members(f)
    mem_html = ""
    if mem:
        lab = {"DTO": "Records", "Repository": "Queries", "Enum": "Values", "Entity": "Maps to"}.get(f["layer"], "Public methods")
        shown = mem[:14]
        mem_html = (f'<div class="mem">{lab}: ' + " ".join(f"<code>{esc(m)}</code>" for m in shown)
                    + (f" … +{len(mem) - 14}" if len(mem) > 14 else "") + "</div>")
    why = f'<div class="why-here">Used here by: {esc(why_here(files, n, group, ctrl))}</div>' if show_why and ctrl else ""
    desc = FILES.get(n, "<i>(no description yet – add one to docs/tools/backend_files.py)</i>")
    return (f'<tr><td class="file"><b>{n}</b>{esc(f["rel"])}</td><td class="num">{f["lines"]}</td>'
            f"<td>{desc}{mem_html}{why}</td></tr>")


def controller_page(files, ctrl, idx):
    info = CONTROLLERS[ctrl]
    group = related(files, ctrl)
    pipe_extra = [p for p in PIPELINE if p not in group]
    total = len(group) + len(pipe_extra)
    eps = endpoints(files[ctrl])
    lines = sum(files[n]["lines"] for n in group)
    own = sorted(n for n in group if files[n]["rel"].startswith(info["folder"] + "/"))

    b = [f'<div class="crumb"><a href="../index.html">Backend guide</a> / {ctrl}</div>',
         f'<section><h2>{idx}. {ctrl} <span class="pill folder">{info["folder"]}/</span> '
         f'<span class="pill {info["pill"]}">{esc(info["auth"])}</span></h2>',
         f'<p class="meta">Base path <code>{info["base"]}</code> · File <code>{files[ctrl]["rel"]}</code></p>',
         f'<h3>What this controller does</h3><p>{info["summary"]}</p>',
         f'<p><b>Who calls it:</b> {info["caller"]}</p>',
         '<h3>How many files are related?</h3>',
         f'<div><span class="stat"><span class="big">{len(group)}</span><small>files this controller reaches<br>(controller → services → repositories → entities)</small></span>'
         f'<span class="stat"><span class="big">{len(own)}</span><small>of them live in its own folder<br><code>{info["folder"]}/</code></small></span>'
         f'<span class="stat"><span class="big">+{len(pipe_extra)}</span><small>security / error files that<br>every request also passes</small></span>'
         f'<span class="stat"><span class="big">{total}</span><small>files involved in total<br>({lines:,} lines in the {len(group)} reached files)</small></span></div>',
         chips(files, group),
         f'<p class="meta">Database tables touched: ' + ", ".join(f"<code>{t.replace('table ', '')}</code>" for t in tables(files, group)) + "</p>",
         "</section>"]

    rows = []
    for e in eps:
        st = {"OK": "200", "CREATED": "201", "NO_CONTENT": "204"}.get(e["status"], e["status"])
        rows.append(f'<tr><td><span class="m {e["verb"]}">{e["verb"]}</span></td><td class="path">{esc(e["path"])}</td>'
                    f'<td>{esc(e["summary"])}</td><td><code>{e["java"]}()</code></td>'
                    f'<td>{"<br>".join("<code>" + esc(c) + "</code>" for c in e["calls"]) or "–"}</td><td>{st}</td></tr>')
    b.append(f'<section><h2>Endpoints <span class="pill folder">{len(eps)}</span></h2>'
             '<p class="meta">Read from the controller code: the HTTP method and path, the Java method that handles it, and what that method calls.</p>'
             '<table><tr><th>Method</th><th>Path</th><th>What it does</th><th>Java method</th><th>Calls</th><th>Success</th></tr>'
             + "".join(rows) + "</table></section>")

    b.append('<section><h2>How the files connect</h2>'
             '<p class="meta">Arrows mean "uses". Solid boxes are in this controller\'s own folder; dashed boxes are borrowed from another feature. '
             'Enums and shared helpers are left out of the picture to keep it readable – they are in the tables below.</p>'
             + dep_diagram(files, ctrl, group) + "</section>")

    method, steps = info["walk"]
    b.append(f'<section><h2>One request, file by file</h2><p class="meta">Example: <code>{esc(method)}</code></p><ol class="walk">'
             + "".join(f"<li><b>{esc(fn)}</b> – {d}</li>" for fn, d in steps) + "</ol>"
             f'<p class="note">Every check, in order, with its error answer: <a href="../../../docs/controllers/{ctrl}.html#logic">deep-logic diagrams for {ctrl} →</a></p></section>')

    b.append('<section><h2>Every related file, explained</h2>'
             '<p class="meta">Grouped by layer. "Used here by" shows which file pulls it in, so you can follow the chain back to the controller.</p>')
    for L in LAYERS:
        names = sorted((n for n in group if files[n]["layer"] == L), key=lambda n: files[n]["rel"])
        if not names:
            continue
        b.append(f'<h3 class="layer-h"><i style="background:{LAYER_COLOUR[L]}"></i>{L} '
                 f'<span class="pill folder">{len(names)}</span></h3><p class="meta">{LAYER_INFO[L][1]}</p>'
                 '<table><tr><th style="width:30%">File</th><th>Lines</th><th>What it does</th></tr>'
                 + "".join(file_row(files, n, group, ctrl) for n in names) + "</table>")
    if pipe_extra:
        b.append(f'<h3 class="layer-h"><i style="background:#1d5fa8"></i>Also involved in every request '
                 f'<span class="pill folder">{len(pipe_extra)}</span></h3>'
                 '<p class="meta">Not called by the controller\'s code, but Spring runs them around every request (filters, security rules, error handling).</p>'
                 '<table><tr><th style="width:30%">File</th><th>Lines</th><th>What it does</th></tr>'
                 + "".join(file_row(files, n, group, None, False) for n in pipe_extra) + "</table>")
    b.append("</section>")

    prev_c = ORDER[idx - 2] if idx > 1 else None
    next_c = ORDER[idx] if idx < len(ORDER) else None
    pager = '<div class="pager">'
    pager += (f'<a href="{prev_c}.html"><small>← Previous</small>{prev_c}</a>' if prev_c else '<a href="../index.html"><small>← Back</small>Overview</a>')
    pager += (f'<a class="next" href="{next_c}.html"><small>Next →</small>{next_c}</a>' if next_c else '<a class="next" href="../files.html"><small>Next →</small>All files A–Z</a>')
    b.append(pager + "</div>")
    return page("../", ctrl, ctrl, "\n".join(b)), group


def index_page(files, groups):
    java = [f for f in files.values()]
    by_layer = {L: sum(1 for f in java if f["layer"] == L) for L in LAYERS + ["Other"]}
    total_lines = sum(f["lines"] for f in java)
    res = []
    for dp, _, fs in os.walk(os.path.join(BACKEND, "src", "main", "resources")):
        res += [os.path.relpath(os.path.join(dp, f), os.path.join(BACKEND, "src", "main", "resources")).replace("\\", "/") for f in fs]
    tests = []
    for dp, _, fs in os.walk(os.path.join(BACKEND, "src", "test")):
        tests += [f for f in fs if f.endswith(".java")]

    b = ['<header class="hero"><h1>Morning Bean backend – controllers and their files</h1>'
         '<p>What each REST controller does, how many files work together behind it, and what every one of those files is for.</p>'
         '<p>Spring Boot 3.5 · Java 17 · PostgreSQL · Flyway · Spring Security + JWT. Package <code>com.morningbean</code>.</p>'
         '<p class="meta">Generated from the source code by <code>docs/tools/build_backend_docs.py</code> – run it again after changing the code.</p></header>']

    b.append('<section id="overview"><h2>The backend in numbers</h2><div>'
             f'<span class="stat"><span class="big">{len(java)}</span><small>Java files in src/main</small></span>'
             f'<span class="stat"><span class="big">{total_lines:,}</span><small>lines of Java</small></span>'
             f'<span class="stat"><span class="big">{len(ORDER)}</span><small>controllers</small></span>'
             f'<span class="stat"><span class="big">{sum(len(endpoints(files[c])) for c in ORDER)}</span><small>HTTP endpoints</small></span>'
             f'<span class="stat"><span class="big">{len(tests)}</span><small>test classes</small></span></div>'
             + chips(files, set(files)) + "</section>")

    rows = []
    mx = max(len(g) for g in groups.values())
    for i, c in enumerate(ORDER, 1):
        info, g = CONTROLLERS[c], groups[c]
        own = sum(1 for n in g if files[n]["rel"].startswith(info["folder"] + "/"))
        pipe = len([p for p in PIPELINE if p not in g])
        bar = f'<span class="bar" style="width:{int(160 * len(g) / mx)}px;background:#c8792f"></span>'
        rows.append(f'<tr><td><a href="controllers/{c}.html"><b>{i}. {c}</b></a><div class="why-here">{info["summary"][:150].rsplit(" ", 1)[0]} …</div></td>'
                    f'<td><code>{info["base"]}</code></td><td><span class="pill {info["pill"]}">{esc(info["auth"])}</span></td>'
                    f'<td>{len(endpoints(files[c]))}</td><td>{own}</td><td>{bar} <b>{len(g)}</b></td><td>+{pipe}</td></tr>')
    b.append('<section id="controllers"><h2>The 7 controllers</h2>'
             '<p class="meta"><b>Own folder</b> = files in the controller\'s feature folder. <b>Related</b> = every file reached by following the code '
             'from the controller (services → repositories → entities, plus the DTOs, enums and helpers they use). '
             '<b>Pipeline</b> = security and error files every request also passes.</p>'
             '<table><tr><th>Controller</th><th>Base path</th><th>Login</th><th>Endpoints</th><th>Own folder</th><th>Related files</th><th>Pipeline</th></tr>'
             + "".join(rows) + "</table></section>")

    lrows = "".join(
        f'<tr><td><span class="chip" style="border-color:{LAYER_COLOUR[L]};color:{LAYER_COLOUR[L]}">{L}</span></td>'
        f'<td><code>{LAYER_INFO[L][0]}</code></td><td>{by_layer[L]}</td><td>{LAYER_INFO[L][1]}</td></tr>' for L in LAYERS)
    b.append('<section id="layers"><h2>How the layers work</h2>'
             '<p>Each feature folder (<code>publicapi/ auth/ shop/ shopmenu/ shoporder/ admin/ telegram/</code>) is split the same way. '
             'A request always flows in one direction:</p>'
             '<div class="flow"><span>HTTP request</span><b>→</b><span>security filters</span><b>→</b><span>Controller</span><b>→</b>'
             '<span>Service</span><b>→</b><span>Repository</span><b>→</b><span>PostgreSQL</span></div>'
             '<p>and the answer goes back as a DTO built by <code>DtoMapper</code>. Errors are thrown as <code>ApiException</code> anywhere and turned into JSON by <code>GlobalExceptionHandler</code>.</p>'
             '<table><tr><th>Layer</th><th>Folder</th><th>Files</th><th>Job</th></tr>' + lrows + "</table>"
             '<div class="grid2" style="margin-top:14px"><div class="box"><h4>Rules the code follows</h4><ul>'
             '<li>Controllers hold no business rules – one line that calls a service.</li>'
             '<li>The shop/admin id always comes from the token (<code>CurrentUser</code>), never from the URL.</li>'
             '<li>Entities never leave the server; DTOs do.</li>'
             '<li>Money is calculated only on the server.</li></ul></div>'
             '<div class="box"><h4>Why a feature borrows files from another</h4><ul>'
             '<li>Services may use another feature\'s repository or service (e.g. ShopController → ShopAuthService for password change).</li>'
             '<li>That is why ShopController reaches the most files: it joins shop, auth, telegram and orders.</li></ul></div></div>'
             "</section>")

    b.append('<section id="pipeline"><h2>Every request passes these files first</h2>'
             '<div class="flow"><span>RateLimitFilter</span><b>→</b><span>JwtAuthFilter</span><b>→</b><span>SessionValidator</span><b>→</b>'
             '<span>SecurityConfig rules</span><b>→</b><span>Controller</span><b>…</b><span>GlobalExceptionHandler (on error)</span></div>'
             '<table><tr><th style="width:30%">File</th><th>Lines</th><th>What it does</th></tr>'
             + "".join(file_row(files, n, set(), None, False) for n in PIPELINE) + "</table></section>")

    rrows = "".join(f"<li><code>src/main/resources/{r}</code> – " + (
        "all settings, read from environment variables" if r.endswith(".yml") else
        "Flyway migration: creates/changes database tables when the app starts") + "</li>" for r in sorted(res))
    b.append('<section id="other"><h2>Files outside the controllers</h2><ul>'
             '<li><code>MorningBeanApplication.java</code> – ' + FILES["MorningBeanApplication"] + '</li>'
             '<li><code>seed/DevSeeder.java</code> – ' + FILES["DevSeeder"] + '</li>'
             '<li><code>shop/service/ShopExpiryJob.java</code> – ' + FILES["ShopExpiryJob"] + ' (not called by any controller)</li>'
             f'{rrows}'
             f'<li><code>src/test/</code> – {len(tests)} unit-test classes ({", ".join(sorted(t[:-5] for t in tests))}).</li>'
             '<li><code>Dockerfile</code>, <code>docker-compose.yml</code>, <code>.env.example</code> – build and run with Docker.</li></ul></section>')
    return page("", "index", "Overview", "\n".join(b))


def files_page(files, groups):
    rows = []
    for n in sorted(files, key=lambda n: files[n]["rel"]):
        users = [c for c in ORDER if n in groups[c]]
        tag = ", ".join(f'<a href="controllers/{c}.html">{c.replace("Controller", "")}</a>' for c in users)
        if n in PIPELINE:
            tag = (tag + " · " if tag else "") + "<i>every request</i>"
        L = files[n]["layer"]
        rows.append(file_row(files, n, set(), None, False).replace(
            "</td></tr>", f'<div class="why-here">Layer: <b style="color:{LAYER_COLOUR.get(L, "#6f6257")}">{L}</b> · Related to: {tag or "– (runs on its own)"}</div></td></tr>'))
    body = ('<div class="crumb"><a href="index.html">Backend guide</a> / All files</div>'
            f'<section><h2>All {len(files)} Java files, A–Z by folder</h2>'
            '<p class="meta">Each file once, with the controllers it is related to.</p>'
            '<table><tr><th style="width:30%">File</th><th>Lines</th><th>What it does</th></tr>' + "".join(rows) + "</table></section>")
    return page("", "files", "All files", body)


def main():
    files = load()
    missing = sorted(n for n in files if n not in FILES)
    if missing:
        print("WARNING – no description for:", ", ".join(missing))
    os.makedirs(os.path.join(OUT, "controllers"), exist_ok=True)
    os.makedirs(os.path.join(OUT, "assets"), exist_ok=True)
    with open(os.path.join(PROJECT, "docs", "assets", "style.css"), encoding="utf-8") as fh:
        css = fh.read()
    with open(os.path.join(OUT, "assets", "style.css"), "w", encoding="utf-8", newline="\n") as fh:
        fh.write(css + CSS_EXTRA)
    groups = {}
    for i, c in enumerate(ORDER, 1):
        html_text, group = controller_page(files, c, i)
        groups[c] = group
        with open(os.path.join(OUT, "controllers", c + ".html"), "w", encoding="utf-8", newline="\n") as fh:
            fh.write(html_text)
        print(f"{c}: {len(endpoints(files[c]))} endpoints, {len(group)} related files")
    for name, text in (("index.html", index_page(files, groups)), ("files.html", files_page(files, groups))):
        with open(os.path.join(OUT, name), "w", encoding="utf-8", newline="\n") as fh:
            fh.write(text)
    print("written to", OUT)


if __name__ == "__main__":
    main()
