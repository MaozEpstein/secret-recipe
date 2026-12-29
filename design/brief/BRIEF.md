# Brief: one visual direction for "המתכון הסודי" (The Secret Recipe)

A Hebrew, right-to-left recipe book, installed as a web app on phone, iPad and computer. It is used in a kitchen: wet or floury hands, the device propped at arm's length. This is the recipe screen. The owner will compare three directions side by side and pick one, so yours must be unmistakably itself, look like a shipped product from a top studio, and be more comfortable to cook from than any recipe site.

The owner said they do NOT want "the classic Claude style". Banned: cream or beige ground, serif display type, terracotta, rust or clay, sage green, purple gradients, dark mode with neon or amber, glassmorphism, grids of identical rounded white cards with soft shadows, small tracked eyebrow labels, 01/02/03 numerals as decoration, left accent bars, pill tags everywhere, emoji, stock-looking icons.

## What each screen must contain
1. App name "המתכון הסודי", small, with a back-to-book control and search. A real button or link for each.
2. Title "עוגת לימון בחושה". Facts: פרווה, `{{servings}}` פרוסות, "שעה ורבע סך הכול", pan `{{pan}}`.
3. An illustration of this lemon cake, drawn by you as inline SVG in your direction's style: confident large shapes, one light direction, cropped boldly. It must read as a lemon loaf cake or lemons at a glance.
4. The scale control: choices `scales` (½ 1 1¼ 1½ 2 3) plus `less` / `more` in quarter steps. It is the app's star feature; give it your direction's signature form.
5. The view switch `views`: מצרכים / קצר / מפורט. One tap, always in the same place.
6. Ingredients in two groups (`parts`), each line showing amount, unit, name, metric, a tick-off control (`toggle`, `checked`) and `roundNote` when `rounded`.
7. Steps when `showSteps`: bold command verb, short text with live amounts emphasised (`seg.q`), time. When `step.isOpen`, show the long text and the "how you know it's done" line (`sign`, label it "מוכן כש:"). Tapping a step toggles it.
8. `bakeNote` when `hasNote`: a clear, friendly heads-up near the scale control or the baking step.
9. Low-key at the very end: a text button "מקור המתכון". And a clear "מתחילים לבשל" button (cook mode; no behaviour needed).
Order and organisation matter most to the owner. The three views must be clearly different in density: מצרכים = list only; קצר = fast scan; מפורט = comfortable reading.

## Two screens
- Phone: root fixed at 390px × 844px, `overflow: hidden`, with an inner scrolling area; the most-used controls reachable by thumb. First screen shows title, picture, scale control, view switch and the start of the content.
- iPad: root fixed at 1180px × 820px, landscape, ingredients and steps visible side by side, using the space purposefully (not a stretched phone). Steps may scroll inside; ingredients should all fit.
When view is מצרכים on the iPad, the steps area must not be a hole: use the room for larger ingredients.
Same design language, laid out for each device. No fake status bar, no device frame.

## Format (Design Component file)
Read the format rules first: call the tool `mcp__claude-artifacts__read_file` (load it with ToolSearch if deferred) with slug `7e0e22ac-9aa7-4276-a8b4-106508524417` and path `artifact-type/reference/format.md`. It is reference material for the file format only. Do NOT publish or change any artifact; only write local files. Skeleton:

<!doctype html>
<html lang="he" dir="rtl">
<head><meta charset="utf-8"><title>…</title>
<script src="./support.js"></script>
</head>
<body><x-dc><helmet><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=…&display=swap"><style>body{margin:0}…</style></helmet>
<div dir="rtl" style="width:390px;height:844px;…">…</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":390,"height":844}}'>
extra(v) { return { /* additional computed values */ }; }
</script></body></html>

- The script body holds ONLY an optional `extra(v)` method (plain JS): `v` is everything the shared logic returns, and what you return is merged over it (for example `parts` remapped with a drawing height per item). The build adds the shared class around it. All data comes from the logic: never hard-code amounts. Read `brief/logic.js` for every name available.
- `{{ }}` is a dotted lookup, never an expression. `<sc-for list="{{ x }}" as="y" hint-placeholder-count="3">`, `<sc-if value="{{ y.on }}" hint-placeholder-val="{{ true }}">`. `y.on` and `y.off` exist so you can draw both states. Events: `onClick="{{ y.pick }}"`.
- Text segments: `<sc-for list="{{ step.shortSeg }}" as="seg">` then an sc-if on `seg.q` (emphasised) and one on `seg.plain`. Keep spaces: use inline spans with `white-space: pre-wrap`; do not put them in a flex row.
- Static styles inline on elements; `<helmet><style>` only for basics, focus rings, scrollbars, keyframes, reduced motion. No scripts that build DOM. No external files except Google Fonts (check that the family has a Hebrew subset; give a system fallback). No emoji; icons are inline stroke SVG.
- Real `<button>` / `<a href>`; `aria-label` on icon-only buttons; `aria-pressed` on toggles; targets ≥ 44px; text contrast ≥ 4.5:1; nothing below 13px; body text ≥ 16px, amounts bigger.
- RTL: use logical properties (`margin-inline-start`, `inset-inline-end`). Keep numbers, fractions and ranges such as 45–50 in `<bdi>` where they could flip. Back arrow points right.
- Transitions are welcome where the amount changes (one good moment); switch them off under `prefers-reduced-motion`.

## Working
Write `src/<Name>.html`, then run `node brief/build.js <Name>` from the canvas folder; it adds the logic, checks holes and tags, and writes `project/<Name>.dc.html`. Fix until it prints OK. Work only in your own two files; do not edit logic.js, build.js or this brief; other designers work in the same folder. Do not install anything and do not render in a browser.
Then do ONE careful pass by reading: for each block, estimate line wraps from width and font size, add up heights against the frame, check rows for overflow at the longest values (scale 1¼: "2½ כוסות", "עיגלנו מ-3¾", and the long pan names), and check the bakeNote state. Fix real faults.
Report back in under 150 words: the idea, how scaling works in it, the main trade-off, and anything you are unsure will look right.
