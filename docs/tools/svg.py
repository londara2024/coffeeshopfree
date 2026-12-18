"""Tiny SVG diagram helpers for the controller guide (flowcharts, sequence diagrams, state diagrams).

No dependencies. Text widths are estimated, so labels are wrapped conservatively.
"""
import html
import math
import textwrap

FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans Khmer', sans-serif"
MONO = "ui-monospace, Consolas, monospace"

# kind -> (fill, stroke, title colour)
KIND = {
    "start": ("#6b3e1e", "#6b3e1e", "#ffffff"),
    "step": ("#ffffff", "#b9a48f", "#2b2118"),
    "db": ("#e3f3ea", "#1f7a4d", "#14532d"),
    "dec": ("#fff4e0", "#c8792f", "#7a4300"),
    "ext": ("#f1eafa", "#6b3fa0", "#4a2a75"),
    "sec": ("#e5eefa", "#1d5fa8", "#123f73"),
    "ok": ("#e3f3ea", "#1f7a4d", "#14532d"),
    "err": ("#fbe9e7", "#b3261e", "#7f1d17"),
    "info": ("#f6f2ec", "#a89886", "#4b3f35"),
    "web": ("#e5eefa", "#1d5fa8", "#123f73"),
    "api": ("#f3e8dc", "#6b3e1e", "#4a2a12"),
}
MUTED = "#6f6257"
INK = "#2b2118"

LEGEND = (
    '<div class="legend">'
    '<span><i style="background:#6b3e1e;border-color:#6b3e1e"></i>request comes in</span>'
    '<span><i style="background:#e5eefa;border-color:#1d5fa8"></i>security check</span>'
    '<span><i style="background:#ffffff;border-color:#b9a48f"></i>work step</span>'
    '<span><i style="background:#fff4e0;border-color:#c8792f"></i>decision</span>'
    '<span><i style="background:#e3f3ea;border-color:#1f7a4d"></i>database / success</span>'
    '<span><i style="background:#f1eafa;border-color:#6b3fa0"></i>Telegram (outside service)</span>'
    '<span><i style="background:#fbe9e7;border-color:#b3261e"></i>error answer</span>'
    "</div>"
)


def esc(s):
    return html.escape(str(s), quote=True)


def wrap(text, maxch):
    out = []
    for part in str(text).split("\n"):
        out.extend(textwrap.wrap(part, max(8, int(maxch)), break_long_words=True, break_on_hyphens=False) or [""])
    return out


def split_text(text):
    title, _, detail = str(text).partition("|")
    return title.strip(), detail.strip()


class Svg:
    def __init__(self, uid):
        self.uid = uid
        self.parts = []
        self.colours = set()

    def marker(self, colour):
        self.colours.add(colour)
        return f"url(#{self.uid}-a-{colour.strip('#')})"

    def add(self, s):
        self.parts.append(s)

    def text(self, x, y, s, size=12, weight=400, fill=INK, anchor="middle", italic=False, mono=False):
        style = ' font-style="italic"' if italic else ""
        fam = MONO if mono else FONT
        self.add(f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" font-weight="{weight}" text-anchor="{anchor}" '
                 f'fill="{fill}" font-family="{fam}"{style}>{esc(s)}</text>')

    def render(self, w, h, label, min_w=None):
        defs = "".join(
            f'<marker id="{self.uid}-a-{c.strip("#")}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" '
            f'markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{c}"/></marker>'
            for c in sorted(self.colours))
        mw = min_w or int(w * 0.72)
        return (f'<div class="diagram"><svg viewBox="0 0 {w:.0f} {h:.0f}" role="img" aria-label="{esc(label)}" '
                f'style="min-width:{mw}px;max-width:{w:.0f}px" xmlns="http://www.w3.org/2000/svg">'
                f"<defs>{defs}</defs>" + "\n".join(self.parts) + "</svg></div>")


# ------------------------------------------------------------------ boxes

def measure(text, w, shape="rect"):
    title, detail = split_text(text)
    inner = w - (44 if shape == "hex" else 22)
    tl = wrap(title, inner / 7.4) if title else []
    dl = wrap(detail, inner / 6.3) if detail else []
    h = 18 + 17 * len(tl) + 15 * len(dl)
    return tl, dl, max(h, 40)


def box(svg, x, y, w, kind, text, shape="rect"):
    fill, stroke, tcol = KIND[kind]
    tl, dl, h = measure(text, w, shape)
    if shape == "hex":
        k = 16
        pts = [(x + k, y), (x + w - k, y), (x + w, y + h / 2), (x + w - k, y + h), (x + k, y + h), (x, y + h / 2)]
        svg.add(f'<polygon points="{" ".join(f"{a:.1f},{b:.1f}" for a, b in pts)}" fill="{fill}" '
                f'stroke="{stroke}" stroke-width="1.6"/>')
    else:
        rx = h / 2 if shape == "pill" else 9
        svg.add(f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{rx:.1f}" fill="{fill}" '
                f'stroke="{stroke}" stroke-width="1.5"/>')
    ch = 17 * len(tl) + 15 * len(dl)
    top = y + (h - ch) / 2
    cx = x + w / 2
    dcol = "#f3e8dc" if kind == "start" else MUTED
    for i, line in enumerate(tl):
        svg.text(cx, top + 13 + i * 17, line, 13, 700, tcol)
    for j, line in enumerate(dl):
        svg.text(cx, top + 17 * len(tl) + 12 + j * 15, line, 11.5, 400, dcol)
    return h


def label(svg, x, y, s, colour=MUTED, anchor="middle", size=11.5, bg=True):
    if not s:
        return
    if bg:
        tw = len(s) * size * 0.56 + 8
        bx = x - tw / 2 if anchor == "middle" else (x - 4 if anchor == "start" else x - tw + 4)
        svg.add(f'<rect x="{bx:.1f}" y="{y - size:.1f}" width="{tw:.1f}" height="{size + 5:.1f}" rx="3" '
                f'fill="#fffdfa" opacity="0.92"/>')
    svg.text(x, y, s, size, 600, colour, anchor)


def arrow(svg, x1, y1, x2, y2, colour="#8a7a6a", dash=False, width=1.5):
    d = ' stroke-dasharray="5 4"' if dash else ""
    svg.add(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{colour}" '
            f'stroke-width="{width}"{d} marker-end="{svg.marker(colour)}"/>')


# ------------------------------------------------------------------ flowchart

NOTE_X, NOTE_W = 14, 172
SPINE_X, SPINE_W = 214, 300
SIDE_X, SIDE_W = 594, 256
FLOW_W = SIDE_X + SIDE_W + 14
GAP = 38


def flowchart(uid, rows, label_text):
    """rows: list of (kind, text, opts). kind 'dec' draws a hexagon; first row should be 'start'.

    opts: err / ok / info -> side box text; side -> label on the side arrow (default 'no' for dec);
          down -> label on the arrow to the next row (default 'yes' for dec with a side box);
          note -> grey annotation on the left; end -> True stops the down arrow after this row.
    """
    svg = Svg(uid)
    y = 16
    placed = []
    for row in rows:
        kind, text = row[0], row[1]
        opts = row[2] if len(row) > 2 else {}
        shape = "hex" if kind == "dec" else ("pill" if kind == "start" else "rect")
        _, _, nh = measure(text, SPINE_W, shape)
        side_kind = next((k for k in ("err", "ok", "info") if k in opts), None)
        sh = measure(opts[side_kind], SIDE_W)[2] if side_kind else 0
        note_lines = wrap(opts["note"], NOTE_W / 5.9) if opts.get("note") else []
        nth = 14 + 14 * len(note_lines) if note_lines else 0
        rh = max(nh, sh, nth)
        placed.append(dict(kind=kind, text=text, opts=opts, shape=shape, y=y, rh=rh, nh=nh, sh=sh,
                           side_kind=side_kind, note=note_lines, nth=nth))
        y += rh + GAP
    total_h = y - GAP + 16

    for i, p in enumerate(placed):
        ny = p["y"] + (p["rh"] - p["nh"]) / 2
        cy = p["y"] + p["rh"] / 2
        p["ny"], p["cy"] = ny, cy
        box(svg, SPINE_X, ny, SPINE_W, p["kind"], p["text"], p["shape"])
        if p["side_kind"]:
            sy = cy - p["sh"] / 2
            box(svg, SIDE_X, sy, SIDE_W, p["side_kind"], p["opts"][p["side_kind"]])
            col = {"err": "#b3261e", "ok": "#1f7a4d", "info": "#8a7a6a"}[p["side_kind"]]
            arrow(svg, SPINE_X + SPINE_W, cy, SIDE_X - 2, cy, col)
            side_lbl = p["opts"].get("side", "no" if p["kind"] == "dec" else "")
            label(svg, (SPINE_X + SPINE_W + SIDE_X) / 2, cy - 7, side_lbl, col)
        if p["note"]:
            top = cy - p["nth"] / 2
            svg.add(f'<rect x="{NOTE_X}" y="{top:.1f}" width="{NOTE_W}" height="{p["nth"]:.1f}" rx="6" '
                    f'fill="#fbf8f3" stroke="#d9cfc2" stroke-dasharray="4 3"/>')
            for j, line in enumerate(p["note"]):
                svg.text(NOTE_X + 9, top + 18 + j * 14, line, 11, 400, MUTED, "start", italic=True)
            svg.add(f'<line x1="{NOTE_X + NOTE_W}" y1="{cy:.1f}" x2="{SPINE_X}" y2="{cy:.1f}" stroke="#d9cfc2" '
                    f'stroke-dasharray="3 3"/>')

    for a, b in zip(placed, placed[1:]):
        if a["opts"].get("end"):
            continue
        x = SPINE_X + SPINE_W / 2
        y1 = a["ny"] + a["nh"]
        y2 = b["ny"] - 2
        arrow(svg, x, y1, x, y2, "#8a7a6a")
        down = a["opts"].get("down", "yes" if a["kind"] == "dec" and a["side_kind"] else "")
        label(svg, x + 8, (y1 + y2) / 2 + 4, down, "#1f7a4d", "start")
    return svg.render(FLOW_W, total_h, label_text, min_w=640)


# ------------------------------------------------------------------ sequence diagram

def sequence(uid, participants, steps, label_text, spacing=200):
    """participants: [(key, name, kind)]; steps:
    ('msg'|'ret'|'async', from, to, text) · ('self', who, text) · ('note', [keys] or key, text, kind)
    · ('div', text)
    """
    svg = Svg(uid)
    n = len(participants)
    x0 = 100
    xs = {k: x0 + i * spacing for i, (k, _, _) in enumerate(participants)}
    w = x0 * 2 + (n - 1) * spacing
    head_h = 48
    y = 16 + head_h + 26
    body = []

    for st in steps:
        t = st[0]
        if t in ("msg", "ret", "async"):
            _, a, b, text = st
            span = abs(xs[b] - xs[a]) or spacing
            lines = wrap(text, (span - 16) / 6.4)
            ay = y + 14 * len(lines) + 4
            body.append(("arrow", t, a, b, lines, y, ay))
            y = ay + 22
        elif t == "self":
            _, a, text = st
            lines = wrap(text, (spacing - 60) / 6.4)
            hgt = max(34, 14 * len(lines) + 12)
            body.append(("self", a, lines, y, hgt))
            y += hgt + 18
        elif t == "note":
            keys = st[1] if isinstance(st[1], list) else [st[1]]
            kind = st[3] if len(st) > 3 else "info"
            left = min(xs[k] for k in keys) - 88
            right = max(xs[k] for k in keys) + 88
            left, right = max(6, left), min(w - 6, right)
            nh = measure(st[2], right - left)[2]
            body.append(("note", left, right, st[2], kind, y, nh))
            y += nh + 16
        elif t == "div":
            body.append(("div", st[1], y))
            y += 34
    bottom = y + 6

    # participants + lifelines
    for k, name, kind in participants:
        fill, stroke, tcol = KIND[kind]
        x = xs[k]
        svg.add(f'<line x1="{x}" y1="{16 + head_h}" x2="{x}" y2="{bottom}" stroke="#cbbfb1" stroke-dasharray="4 4"/>')
        bw = min(spacing - 20, 176)
        title, detail = split_text(name)
        svg.add(f'<rect x="{x - bw / 2:.1f}" y="16" width="{bw}" height="{head_h}" rx="9" fill="{fill}" '
                f'stroke="{stroke}" stroke-width="1.5"/>')
        if detail:
            svg.text(x, 36, title, 13, 700, tcol)
            svg.text(x, 53, detail, 11, 400, MUTED)
        else:
            svg.text(x, 45, title, 13, 700, tcol)

    for item in body:
        if item[0] == "arrow":
            _, t, a, b, lines, ty, ay = item
            x1, x2 = xs[a], xs[b]
            colour = {"msg": INK, "ret": "#6f6257", "async": "#6b3fa0"}[t]
            off = 4 if x2 > x1 else -4
            arrow(svg, x1 + off, ay, x2 - off, ay, colour, dash=(t != "msg"))
            mid = (x1 + x2) / 2
            for j, line in enumerate(lines):
                svg.text(mid, ty + 12 + j * 14, line, 11.5, 500, colour if t != "ret" else MUTED)
        elif item[0] == "self":
            _, a, lines, ty, hgt = item
            x = xs[a]
            svg.add(f'<path d="M{x + 4},{ty + 4} h34 v{hgt - 8} h-30" fill="none" stroke="{INK}" stroke-width="1.4" '
                    f'marker-end="{svg.marker(INK)}"/>')
            for j, line in enumerate(lines):
                svg.text(x + 46, ty + 14 + j * 14, line, 11.5, 500, INK, "start")
        elif item[0] == "note":
            _, left, right, text, kind, ty, nh = item
            box(svg, left, ty, right - left, kind, text)
        elif item[0] == "div":
            _, text, ty = item
            svg.add(f'<line x1="8" y1="{ty + 12}" x2="{w - 8}" y2="{ty + 12}" stroke="#c8792f" stroke-dasharray="6 4"/>')
            tw = len(text) * 6.6 + 20
            svg.add(f'<rect x="{w / 2 - tw / 2:.1f}" y="{ty + 1}" width="{tw:.1f}" height="22" rx="11" '
                    f'fill="#fff4e0" stroke="#c8792f"/>')
            svg.text(w / 2, ty + 16, text, 11.5, 700, "#7a4300")
    return svg.render(w, bottom + 10, label_text, min_w=min(int(w), 680))


# ------------------------------------------------------------------ state diagram

def _clip(cx, cy, hw, hh, tx, ty):
    dx, dy = tx - cx, ty - cy
    if dx == 0 and dy == 0:
        return cx, cy
    s = min(hw / abs(dx) if dx else math.inf, hh / abs(dy) if dy else math.inf)
    return cx + dx * s, cy + dy * s


def states(uid, w, h, nodes, edges, label_text):
    """nodes: {key: (cx, cy, kind, text, width)}; edges: (a, b, text, opts{bend, colour, dash, lx, ly})."""
    svg = Svg(uid)
    geo = {}
    for k, (cx, cy, kind, text, bw) in nodes.items():
        bh = measure(text, bw)[2]
        geo[k] = (cx, cy, bw / 2 + 3, bh / 2 + 3)
    for a, b, text, *rest in edges:
        o = rest[0] if rest else {}
        ax, ay, ahw, ahh = geo[a]
        bx, by, bhw, bhh = geo[b]
        bend = o.get("bend", 0)
        mx, my = (ax + bx) / 2, (ay + by) / 2
        length = math.hypot(bx - ax, by - ay) or 1
        cx, cy = mx - (by - ay) / length * bend, my + (bx - ax) / length * bend
        sx, sy = _clip(ax, ay, ahw, ahh, cx, cy)
        ex, ey = _clip(bx, by, bhw, bhh, cx, cy)
        colour = o.get("colour", "#8a7a6a")
        d = ' stroke-dasharray="5 4"' if o.get("dash") else ""
        svg.add(f'<path d="M{sx:.1f},{sy:.1f} Q{cx:.1f},{cy:.1f} {ex:.1f},{ey:.1f}" fill="none" stroke="{colour}" '
                f'stroke-width="1.6"{d} marker-end="{svg.marker(colour)}"/>')
        lx = 0.25 * sx + 0.5 * cx + 0.25 * ex + o.get("lx", 0)
        ly = 0.25 * sy + 0.5 * cy + 0.25 * ey + o.get("ly", 0)
        for j, line in enumerate(str(text).split("\n")):
            label(svg, lx, ly + 4 + j * 14, line, colour if colour != "#8a7a6a" else MUTED)
    for k, (cx, cy, kind, text, bw) in nodes.items():
        bh = measure(text, bw)[2]
        box(svg, cx - bw / 2, cy - bh / 2, bw, kind, text)
    return svg.render(w, h, label_text, min_w=min(w, 640))
