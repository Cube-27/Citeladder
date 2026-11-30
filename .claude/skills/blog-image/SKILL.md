---
name: blog-image
description: Create the image for a CiteLadder article - the line drawing shown on its blog card, with alt text. Use when adding a blog post, research guide or study page, when an article's image is missing or wrong, or when a new drawing is needed.
---

# Article images

Every article on the marketing site has one image, drawn in code, never a picture file. Blog posts,
guides and studies get a line drawing of the article's subject (owner, 2026-11-30); derived pages get
a drawing filled with their own data. It is shown on the article's card on `/blog`, the
study indexes and related-article cards, not on the article itself. The build fails when an article
has none.

## Where an image comes from

| Article | Source of its image |
| --- | --- |
| Blog post, research guide, `/research/*` study | An entry in `ARTICLE_ART`, keyed by the article's path (`frontend/lib/marketing-content/article-art-specs.ts`) |
| `/ai-crawlers/*`, `/buyer-prompts/*`, `/claude-recommendations/*` | Derived from the page's own tables and prompt list in `frontend/apps/marketing/src/article-catalog.ts`; add nothing. Crawler and recommendation pages alternate between two compositions so neighbours differ |

A derived page that throws at build is missing the table its section reads; fix the page, not the reader.

## Adding a drawing

1. Read the article. Pick the one thing it is about and a picture of it a reader gets at a glance:
   the objects involved (a page, an answer, a cart, a crawler) and what happens between them, or
   the shape of its headline figure (two bars, a ring, a rising line).
2. Reuse a subject from `ArtDrawing` (`frontend/lib/marketing-content/article-art.ts`) only when no
   other article on the same index uses it. Otherwise draw a new one:
   - Add the subject name to `ArtDrawing`, the component to one of the `drawings-*.tsx` files in
     `frontend/components/marketing/art/` (`answers`, `charts`, `flows`; start a new file before one
     passes the size limit) and its line in `DRAWINGS` (`article-drawing.tsx`).
   - Draw on the 320 by 180 canvas with `rect`, `circle`, `path` and the shared glyphs in
     `drawing-parts.tsx`. Keep shapes at least 10 units from the edge and gaps of 8 or more.
3. Add `{ kind: 'drawing', subject, label }` to `ARTICLE_ART` under the article's path. `label` is
   the alt text: one sentence saying what the drawing shows. Add the card's short title and
   one-line summary to `ARTICLE_CARD_COPY` (`article-card-copy.ts`): a title of about 30 to 45
   characters and a summary of up to about 65, each at most two rows on the card. The article keeps
   its own H1 and meta description.
4. Check it on `/blog` at desktop and phone width: nothing clipped, nothing touching.

## The drawing style

- Thin ink outlines with no fill. Lines stand in for text; nothing is written out.
- One accent per drawing marks the point of the article: `data-tone="wash"` (accent outline with a
  soft fill) on the shape that matters, `accent` for a line, `dot` for a filled mark, `on-dot` for a
  stroke on top of a dot. `faint` is for grid lines, connectors and secondary text lines.
- At most two short `<text>` labels, and only words or figures from the article ("15%", "llms.txt").
  Never invent a number, a brand or a result. Derived drawings may label more, from the page's data.
- No colours, stroke widths or font sizes in the component; `.cl-adraw` in `article-art.css` owns them.
- The drawing sits centred at about two thirds of the frame; do not scale it up to fill.
- An image differs from its neighbours on the index: no two articles share a subject there.

## Derived pages

`robots`, `blocked`, `questions`, `ranking` and `answer` are drawings in the same style, filled with
the page's own data by `article-catalog.ts` and drawn in `drawings-derived.tsx` (a crawler's token and
block rate, a brand and its prompts, brand shares as bars or a starred list). Their alt text comes
from `articleArtAlt`. Do not use them for an authored article, and do not add image files.
