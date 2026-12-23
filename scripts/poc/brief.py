"""Regenerate the checked in briefing sheet with Python 3 and ReportLab 4.4.9."""
from pathlib import Path
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase.pdfmetrics import stringWidth

width, height = A4
pdf = Canvas(str(Path(__file__).with_name("Hardwire-brief.pdf")), pagesize=A4, invariant=True)
pdf.setTitle("Hardwire | The two week validation decision")
pdf.setAuthor("Hardwire")
ink, grey, green, pale = "#151815", "#454E43", "#365D2A", "#C6E5B3"
left, right = 38, width - 38

def box(x, y, w, h, color):
    pdf.setFillColor(HexColor(color))
    pdf.rect(x, height - y - h, w, h, stroke=0, fill=1)

def text(x, y, value, size=11, color=ink, bold=False, limit=None):
    font = "Helvetica-Bold" if bold else "Helvetica"
    assert stringWidth(value, font, size) <= (limit or right - x) + 1, value
    pdf.setFont(font, size)
    pdf.setFillColor(HexColor(color))
    pdf.drawString(x, height - y, value)

def paragraph(x, y, value, size=11.2, leading=15, color=grey):
    for line in value.splitlines():
        text(x, y, line, size, color)
        y += leading

def rule(y):
    box(left, y, right - left, .7, "#BDC6B7")

box(0, 0, width, 170, "#111310")
text(left, 36, "hardwire", 20, "#FFFFFF", True)
text(385, 34, "PRIVATE   /   COFOUNDER BRIEF", 10, pale, True)
text(left, 91, "Agentic actions.", 38, "#FFFFFF", True)
text(left, 132, "Without the clicks.", 38, pale, True)

text(left, 207, "Can a team catch a missing approval before it ships?", 19, ink, True)
paragraph(left, 232, """Start with teams building agent tools in Node. An engineer removes the consent requirement
from an email preference. The input still accepts a boolean. The app can undo the change.
Everything looks valid, but the team promised users it would always ask first.""")

box(left, 281, right - left, 71, "#F0F4EC")
for x, label, value, color in [(52, "PROPOSED CHANGE", "Remove consent", ink),
                                (239, "FORMAT CHECK", "Valid", green),
                                (395, "TEAM TEST", "Blocked", "#954121")]:
    text(x, 305, label, 9.5, grey, True)
    text(x, 332, value, 16, color, True)
for x in [220, 376]:
    box(x, 295, .75, 43, "#C2CABB")

text(left, 386, "What we give developers", 15.5, ink, True)
paragraph(left, 407, """One reviewed contract describes inputs, effects and approvals. Hardwire checks requests and
generates a tool description for the Model Context Protocol (MCP). A separate team test protects
the consent rule in code review. The app still handles identity, authorization and execution.""")
rule(457)
text(left, 486, "What the prototype shows", 15.5, ink, True)
text(left, 510, "Approval", 11.5, green, True)
paragraph(129, 510, """A €25 request fails against a €24 invoice. Cancellation leaves it unpaid.
Approving the exact amount changes only the local example.""")
text(left, 554, "Outcome", 11.5, green, True)
paragraph(129, 554, """A browser receipt can miss agent purchases. A sample order ledger covers
both routes. The planner designs the comparison. It collects no events.""")
text(left, 598, "Limits", 11.5, green, True)
paragraph(129, 598, """On six synthetic pages, four drafts score at least 80/100. Accuracy on real
sites and willingness to keep the check are still open questions.""")

box(left, 650, right - left, 3, green)
text(left, 683, "The decision today", 19, ink, True)
text(left, 709, "Commit two weeks. Name two owners. Book the review for day 14.", 13, green, True)
paragraph(left, 734, """One founder asks five outside developers to show an accepted input, a rejection and the
matching tool description. The other asks an app owner to review one real action.""")
paragraph(left, 778, """Continue if at least four of five finish unaided and one owner agrees to the review.
Otherwise, fix the first repeated obstacle or revisit the use case before expanding.""", color=ink)
pdf.showPage()
pdf.save()
