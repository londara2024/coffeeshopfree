"""Adds a 'Deep logic' section (flowcharts, sequence and state diagrams) to every controller page.

Run from anywhere:  python docs/tools/build_logic.py
Safe to run again: the section between the LOGIC markers is replaced.
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(__file__))
from svg import LEGEND  # noqa: E402
import logic_public_auth as pa  # noqa: E402
import logic_rest as rest  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
PAGES = os.path.join(HERE, "..", "controllers")
START, END = "<!-- LOGIC:START -->", "<!-- LOGIC:END -->"
JUMP_START, JUMP_END = "<!-- LOGIC-JUMP:START -->", "<!-- LOGIC-JUMP:END -->"

CONTROLLERS = [
    ("PublicController.html", pa.public),
    ("AuthController.html", pa.auth),
    ("ShopController.html", rest.shop),
    ("ShopMenuController.html", rest.menu),
    ("ShopOrderController.html", rest.orders),
    ("AdminController.html", rest.admin),
    ("TelegramWebhookController.html", rest.telegram),
]


def render(blocks):
    toc = "".join(f'<li><a href="#{b["id"]}">{b["title"]}</a></li>' for b in blocks)
    out = [START, '<section id="logic">',
           '<h2>Deep logic <span class="pill folder">flowcharts · sequences · states</span></h2>',
           '<p class="meta">Every check the code makes, in the order it makes them. Read a flowchart top to bottom: '
           'the middle column is the happy path, boxes on the right are where the request stops, notes on the left explain <i>why</i>.</p>',
           LEGEND, f'<ol class="toc">{toc}</ol>', "</section>"]
    for b in blocks:
        out.append(f'<section id="{b["id"]}" class="logic">')
        out.append(f'<h3 class="logic-title">{b["title"]}</h3>')
        if b.get("intro"):
            out.append(f'<p>{b["intro"]}</p>')
        out.append(b["diagram"])
        if b.get("points"):
            out.append('<div class="why"><b>Why it works this way</b><ul>'
                       + "".join(f"<li>{p}</li>" for p in b["points"]) + "</ul></div>")
        out.append("</section>")
    out.append(END)
    return "\n".join(out)


def main():
    for name, fn in CONTROLLERS:
        path = os.path.join(PAGES, name)
        with open(path, encoding="utf-8") as f:
            page = f.read()
        blocks = fn()
        section = render(blocks)
        if START in page:
            page = re.sub(re.escape(START) + r".*?" + re.escape(END), lambda _: section, page, flags=re.S)
        else:
            # put it right after the controller's main section
            i = page.index("</section>") + len("</section>")
            page = page[:i] + "\n" + section + page[i:]
        jump = (f'{JUMP_START}<p class="note">Want the details? <a href="#logic">Deep logic ↓</a> has '
                f'{len(blocks)} diagrams that walk through every check this controller makes.</p>{JUMP_END}')
        if JUMP_START in page:
            page = re.sub(re.escape(JUMP_START) + r".*?" + re.escape(JUMP_END), lambda _: jump, page, flags=re.S)
        else:
            page = page.replace("<h3>Endpoints</h3>", jump + "\n  <h3>Endpoints</h3>", 1)
        with open(path, "w", encoding="utf-8", newline="\n") as f:
            f.write(page)
        print(f"{name}: {len(blocks)} blocks, {page.count('<svg')} diagrams")


if __name__ == "__main__":
    main()
