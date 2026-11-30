---
name: blog-image
description: Create the image for a CiteLadder article - the drawn UI snapshot shown on its blog card and as its article hero, with alt text. Use when adding a blog post, research guide or study page, when an article's image is missing or wrong, or when a new image composition is needed.
---

# Article images

Every article on the marketing site has one image: a small UI snapshot drawn in code, never a picture
file. It is shown on the article's card on `/blog`, the study indexes and related-article cards, not on the article itself. The build fails when an article
has none.

## Where an image comes from

| Article | Source of its image |
| --- | --- |
| Blog post, research guide, `/research/*` study | An entry in `ARTICLE_ART`, keyed by the article's path (`frontend/lib/marketing-content/article-art-specs.ts`) |
| `/ai-crawlers/*`, `/buyer-prompts/*`, `/claude-recommendations/*` | Derived from the page's own tables and prompt list in `frontend/apps/marketing/src/article-catalog.ts`; add nothing. Crawler and recommendation pages alternate between two compositions so neighbours differ |

A derived page that throws at build is missing the table its section reads; fix the page, not the reader.

## Adding an image

1. Read the article. Pick the one thing it is about: its steps, the things it compares, its headline
   figure, a ranking, or the question it answers.
2. Pick the kind from the `ArticleArt` union (`frontend/lib/marketing-content/article-art.ts`) that shows it:
   - `steps`: a method in order (up to 4 steps)
   - `list`: named things with no order (up to 4), `meta` is a short count or scope
   - `ranking`: 2 to 4 measured shares as horizontal meters, `share` between 0 and 1
   - `bars`: 2 to 4 measured values as vertical bars, the first one highlighted
   - `stat`: one figure, its caption and a short scope note
   - `ring`: a `stat` whose figure is a share of a whole, drawn as a ring
   - `tree`: one root and up to 4 short chips per row, joined by lines; a chip can carry an engine mark
   - `versus`: two columns, up to 3 items each
   - `answer`: a question put to one engine with up to 3 short chips
   - `robots`, `blocked`, `questions`: derived pages only
3. Add the entry to `ARTICLE_ART` under the article's path, and the card's short title and one-line
   summary to `ARTICLE_CARD_COPY` (`article-card-copy.ts`): a title of about 30 to 45 characters and
   a summary of up to about 65, each at most two rows on the card. The article keeps its own H1 and
   meta description.
4. Check it on `/blog` at desktop and phone width: nothing clipped, nothing outside the frame.

## What goes in it

- Only words and figures that appear in the article. Never invent a number, a brand or a result.
- Short labels: a title of 2 to 4 words, items of up to about 30 characters. Longer text is cut off.
- Prefer a drawing (`bars`, `ring`, `tree`, `ranking`) over a text panel. A `steps`, `list` or
  `ranking` with 4 rows fades out at the bottom edge on purpose.
- An image differs from its neighbours on the index by its content, and by its kind where the article allows.
- Alt text is generated from the same data by `articleArtAlt`; never write it by hand. If it reads badly,
  the labels are wrong.

## A new composition

When no kind fits, add a variant to the `ArticleArt` union, its sentence in `articleArtAlt` and its
renderer in `frontend/components/marketing/art/article-art.tsx`, built only from the parts in `art-parts.tsx`.
The parts sit in a centred column, so a composition never needs coordinates; placement rules for a kind
go in `article-art.css`. The exhaustive `never` checks name every place to extend. Do not add image files.
