import os
import re
from html import escape

# Define the card layout dimensions (in inches and converted to points/pixels at 96 DPI or standard 72 DPI standard, SVG units can be raw numbers or inches directly)
# 2.5 inches width x 3.25 inches height
# Let's arrange them in a grid: e.g. 4 columns by 5 rows (17 card types)
# Page dimensions or canvas dimensions:
# Width = 4 * 2.5 in = 10 in + margins = 11 in
# Height = 5 * 3.25 in = 16.25 in + margins = 17.5 in

# Card definition list: (Name, Points Text, Rules Text, Accent Color)
cards_data = [
    {
        "name": "Rat",
        "points": "10 Points",
        "rules": "No special effect.",
        "color": "#8D6E63", # Brownish
        "count": 15
    },
    {
        "name": "Three Blind Mice",
        "points": "9 Points",
        "rules": "Counts as 3 Rats.",
        "color": "#A1887F",
        "count": 1
    },
    {
        "name": "Mousetrap",
        "points": "0 Points",
        "rules": "Rats in ALL yards are only worth 1 point each.",
        "color": "#D32F2F", # Red
        "count": 1
    },
    {
        "name": "Squirrel",
        "points": "10 Points",
        "rules": "PLAY: Draw 2 cards, then discard 2 cards from your hand.",
        "color": "#E65100", # Orange
        "count": 8
    },
    {
        "name": "Bluejay",
        "points": "10 Points",
        "rules": "DRAW STEP: If you have 2+ Bluejays in your yard, you may draw 3 cards & discard 2 instead.",
        "color": "#1976D2", # Blue
        "count": 4
    },
    {
        "name": "Crow",
        "points": "10 Points",
        "rules": "PLAY: Look at another player's hand and steal 1 card. They draw 1 card.",
        "color": "#37474F", # Dark Slate
        "count": 4
    },
    {
        "name": "Vulture",
        "points": "10 Points",
        "rules": "DRAW STEP: If you have 2+ Vultures in your yard, you may take 1 card from discard instead.",
        "color": "#4E342E", # Dark Brown
        "count": 4
    },
    {
        "name": "Mockingbird",
        "points": "10 Points",
        "rules": "Counts as every other type of bird.",
        "color": "#00838F", # Teal
        "count": 4
    },
    {
        "name": "Raccoon",
        "points": "10 Points",
        "rules": "PLAY: Steal 1 Trash card from another player's yard.",
        "color": "#424242", # Grey
        "count": 6
    },
    {
        "name": "Cat",
        "points": "10 Points",
        "rules": "PLAY: Steal 1 Rat, Squirrel, Mockingbird, or Bluejay from another yard.",
        "color": "#F57C00", # Warm Amber/Orange
        "count": 6
    },
    {
        "name": "Coyote",
        "points": "0 Points",
        "rules": "PLAY: Steal ANY 1 animal card from another player's yard.",
        "color": "#BF360C", # Rust
        "count": 2
    },
    {
        "name": "Dog",
        "points": "10 Points",
        "rules": "PROTECT: Players cannot use Raccoon, Cat, or Crow to steal from you.",
        "color": "#2E7D32", # Green
        "count": 6
    },
    {
        "name": "Armadillo",
        "points": "20 Points",
        "rules": "No special effect.",
        "color": "#6D4C41", # Armadillo Brown
        "count": 1
    },
    {
        "name": "Bear",
        "points": "0 Points",
        "rules": "PLAY: End the game immediately.",
        "color": "#B71C1C", # Deep Red
        "count": 1
    },
    {
        "name": "Cheese",
        "points": "5 Pts / Rat",
        "rules": "+5 points for each Rat in your yard.",
        "color": "#FBC02D", # Gold/Yellow
        "count": 6
    },
    {
        "name": "Trash",
        "points": "5 Pts / Match",
        "rules": "+5 points for each Rat or Raccoon in your yard.",
        "color": "#616161", # Mid Grey
        "count": 6
    },
    {
        "name": "Bird Seed",
        "points": "5 Pts / Match",
        "rules": "+5 points for each Squirrel, Bluejay, or Mockingbird in your yard.",
        "color": "#F57F17", # Amber
        "count": 6
    },
	{
		"name": "Skunk",
		"points": "5 Points",
		"rules": "PLAY: All dogs in fields go to the discard",
		"color": "#BF360C", # Rust
        "count": 2
	},
	{
		"name": "Possum",
		"points": "10 Points",
		"rules": "PLAY: take 1 card from the discard, then discard a card from hand",
        "color": "#4E342E", # Dark Brown
        "count": 4
	},
	{
        "name": "Bobcat",
        "points": "0 Points",
        "rules": "PLAY: Steal 1 Rat, Squirrel, Mockingbird, or Bluejay from another yard. (ignore dogs)",
        "color": "#F57C00", # Warm Amber/Orange
        "count": 2
    },
	{
        "name": "Turkey",
        "points": "5 Pts/ turkey",
        "rules": "+5 points for Turkey (including this one) in your yard",
        "color": "#F57C00", # Warm Amber/Orange
        "count": 6
    },
	{
		"name": "Skunk",
		"points": "5 Points",
		"rules": "PLAY: All dogs in fields go to the discard",
		"color": "#BF360C", # Rust
        "count": 2
	},
	{
        "name": "Rabbit",
        "points": "10 Points",
        "rules": "PLAY: you may play another Rabbit. If you do, draw a card",
        "color": "#F57C00", # Warm Amber/Orange
        "count": 8
    },

]

# We will generate letter-sized portrait SVG pages for printing.
# Dimensions in inches:
card_w_in = 2.5
card_h_in = 3.25
page_w_in = 8.5
page_h_in = 11.0
margin_x_in = 0.25
margin_y_in = 0.25
cols = 3
rows_per_page = 3

gap_x_in = (page_w_in - 2 * margin_x_in - cols * card_w_in) / (cols - 1)
gap_y_in = (page_h_in - 2 * margin_y_in - rows_per_page * card_h_in) / (rows_per_page - 1)
cards_per_page = cols * rows_per_page

if gap_x_in < 0 or gap_y_in < 0:
    raise ValueError("Card size and margins do not allow the requested 3x3 layout to fit on the page.")

deck_cards = []
for card in cards_data:
    deck_cards.extend([card] * card["count"])

page_count = (len(deck_cards) + cards_per_page - 1) // cards_per_page

# Standard SVG units can use inches directly via CSS/attributes: width="...in" viewBox="0 0 W H" where 1 in = 96 px or 72 px.
# Let's use 1 in = 100 px internally for standard viewBox coordinates for crystal clear rendering.
px_per_in = 100

def in2px(val):
    return round(val * px_per_in, 2)


def format_rules_text(line):
    parts = []
    last_idx = 0
    for match in re.finditer(r'\b([A-Z][A-Z ]*:)', line):
        start, end = match.span(1)
        if start > last_idx:
            parts.append(escape(line[last_idx:start]))
        parts.append(f'<tspan font-weight="bold">{escape(match.group(1))}</tspan>')
        last_idx = end
    if last_idx < len(line):
        parts.append(escape(line[last_idx:]))
    return "".join(parts)

page_vw = in2px(page_w_in)
page_vh = in2px(page_h_in)

cw = in2px(card_w_in) # 250
ch = in2px(card_h_in) # 325

output_svg_path = "yard_game_cards_multipage.svg"

def append_svg_header(svg_lines):
    svg_lines.append(
        f'<svg xmlns="http://www.w3.org/2000/svg" '
        f'xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" '
        f'xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" '
        f'width="{page_w_in}in" height="{page_h_in}in" viewBox="0 0 {page_vw} {page_vh}">'
    )
    svg_lines.append(
        '  <sodipodi:namedview id="namedview1" pagecolor="#ffffff" bordercolor="#666666" '
        'borderopacity="1.0" inkscape:showpageshadow="0" inkscape:pagecheckerboard="0" '
        'inkscape:deskcolor="#d1d1d1">'
    )
    for page_idx in range(page_count):
        page_y = page_idx * page_vh
        svg_lines.append(
            f'    <inkscape:page x="0" y="{page_y}" width="{page_vw}" height="{page_vh}" '
            f'id="page{page_idx + 1}" inkscape:label="Page {page_idx + 1}" />'
        )
    svg_lines.append('  </sodipodi:namedview>')
    svg_lines.append('  <style>')
    svg_lines.append('    .card-border { fill: #FFFFFF; stroke: #333333; stroke-width: 3; rx: 12; ry: 12; }')
    svg_lines.append('    .card-title { font-family: "Comic Sans MS", "Chalkboard SE", "Trebuchet MS", sans-serif; font-weight: bold; font-size: 24px; text-anchor: middle; fill: #111111; }')
    svg_lines.append('    .card-count { font-family: sans-serif; font-size: 20px; font-weight: bold; fill: #666666; text-anchor: end; }')
    svg_lines.append('    .picture-box { fill: #FFFFFF; stroke: #CCCCCC; stroke-width: 1.5; rx: 6; ry: 6; }')
    svg_lines.append('    .banner-bg { rx: 4; ry: 4; }')
    svg_lines.append('    .points-text { font-family: "Arial Black", "Impact", sans-serif; font-weight: bold; font-size: 22px; text-anchor: middle; fill: #FFFFFF; }')
    svg_lines.append('    .rules-text { font-family: "Helvetica Neue", Arial, sans-serif; font-size: 17px; fill: #222222; text-anchor: middle; }')
    svg_lines.append('  </style>')


def append_card(svg_lines, card, x, y):
    # Outer Card Rectangle
    svg_lines.append(f'  <g id="card_{card["name"].lower().replace(" ", "_")}">')
    # White card background with subtle shadow box
    svg_lines.append(f'    <rect x="{x}" y="{y}" width="{cw}" height="{ch}" class="card-border" />')
    
    # Title Header Area (Height: ~32px)
    # Card Name
    title_y = y + 22
    svg_lines.append(f'    <text x="{x + cw/2-5}" y="{title_y}" class="card-title">{escape(card["name"])}</text>')
    
    # Card Count Badge (Top-Right corner)
    svg_lines.append(f'    <text x="{x + cw - 10}" y="{y + 22}" class="card-count">x{card["count"]}</text>')
    
    # Picture Box Area (60% of the card height with tighter outer margins)
    pic_x = x + 8
    pic_y = y + 30
    pic_w = cw - 16
    pic_h = round(ch * 0.6, 2)
    
    svg_lines.append(f'    <rect x="{pic_x}" y="{pic_y}" width="{pic_w}" height="{pic_h}" class="picture-box" />')
    
    # Points Banner Area (Under Picture)
    pts_y = pic_y + pic_h + 6
    pts_h = 24
    svg_lines.append(f'    <rect x="{pic_x}" y="{pts_y}" width="{pic_w}" height="{pts_h}" fill="{card["color"]}" class="banner-bg" />')
    svg_lines.append(f'    <text x="{x + cw/2}" y="{pts_y + 20}" class="points-text">{escape(card["points"])}</text>')
    
    # Rules Area (Under Points)
    rules_top = pts_y + pts_h + 8
    
    # Word wrap rules text if needed
    words = card["rules"].split(" ")
    lines = []
    curr_line = ""
    for w in words:
        if len((curr_line + " " + w).strip()) > 28:
            lines.append(curr_line.strip())
            curr_line = w + " "
        else:
            curr_line += w + " "
    if curr_line:
        lines.append(curr_line.strip())
        
    line_height = 15
    start_y = rules_top + 14
    if len(lines) == 1:
        start_y = rules_top + 18
        
    for l_idx, line in enumerate(lines):
        formatted_line = format_rules_text(line)
        svg_lines.append(f'    <text x="{x + cw/2}" y="{start_y + l_idx * line_height}" class="rules-text">{formatted_line}</text>')
        
    svg_lines.append('  </g>')

for existing_name in os.listdir("."):
    if existing_name.startswith("yard_game_cards_page_") and existing_name.endswith(".svg"):
        os.remove(existing_name)
    elif existing_name == output_svg_path:
        os.remove(existing_name)

svg_lines = []
append_svg_header(svg_lines)

for page_idx in range(page_count):
    page_cards = deck_cards[page_idx * cards_per_page:(page_idx + 1) * cards_per_page]
    page_offset_y = page_idx * page_vh
    svg_lines.append(f'  <g id="page_{page_idx + 1}" inkscape:groupmode="layer" inkscape:label="Page {page_idx + 1}">')

    for idx, card in enumerate(page_cards):
        r = idx // cols
        c = idx % cols

        x = in2px(margin_x_in + c * (card_w_in + gap_x_in))
        y = in2px(margin_y_in + r * (card_h_in + gap_y_in)) + page_offset_y
        append_card(svg_lines, card, x, y)

    svg_lines.append('  </g>')

svg_lines.append('</svg>')

with open(output_svg_path, "w", encoding="utf-8") as f:
    f.write("\n".join(svg_lines))

print(f"Generated 1 multi-page SVG: {output_svg_path} ({page_count} page(s))")