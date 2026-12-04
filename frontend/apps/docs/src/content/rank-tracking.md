---
title: 'Rank tracking'
description: 'Track where your site ranks on Google for keywords you choose, and whether the AI Overview cites you.'
group: 'Measure and understand'
order: 165
updated: '2026-12-05'
---

**Rank tracking**, under **SEO** in the sidebar, checks the Google results for keywords you choose: your best position and page, where your tracked competitors rank, whether an AI Overview showed and whether it cited your site. Positions are what Google showed at each check, not estimates. [Keyword research](/keyword-research/) datasets are a separate, estimated source.

## Add keywords

**Add keywords** takes one keyword per line; **Import CSV** reads the first column of a file, with or without a `keyword` header. Add keywords you don't rank for yet too. Each keyword is checked in one market (one of your project's markets) and on one device, **Desktop** by default or **Mobile**. The same keyword can be tracked in several markets and on both devices. A project tracks up to 500 keywords; a keyword already tracked for that market and device is skipped, and the drawer reports what was added, already tracked or not added.

Open a keyword and choose **Stop tracking** to remove it from the list. Its history is kept, and adding the same keyword for the same market and device again brings it back with that history.

## Check positions

**Check now** checks every keyword once. The schedule next to it is **Off** until you choose **Daily**, **Weekly** or **Monthly**; a scheduled check measures the keywords tracked when it runs. Checks run through the DataForSEO connection that measures Google AI Overviews, read the top 100 results and are charged like a visibility run: one prompt run per keyword checked. Keywords in a market Google search can't measure are not checked. One check runs at a time per project.

## Read the results

The figures show **Keywords**, how many checked keywords are **In top 10**, the **Average position** of the keywords that ranked, how many are **Cited in AI Overview** out of those where one showed, and how many are **Not run yet**. **Average position** charts the daily average over the last 90 days.

The table lists each keyword with its market and device:

- **Position**: your best organic position. **Not ranked** means the check ran and your site was not in the top 100; **Failed** means the check could not be read; **—** means it has not run. None of them counts as zero.
- **Change**: the move since the previous check, where a lower position is better; **Entered** and **Dropped** mark a keyword that came into or left the results.
- **AI Overview**: **Cited**, **Not cited** or **No AI Overview**.
- **Top competitor**: the best-ranked of your [tracked competitors](/competitors/).

Open a keyword for its position chart and its checks from the last year, up to the newest 400.

## Drops become Actions

After a check, a keyword that was in the top 10 at its previous check and is outside it now opens an Action on the page that ranked. A keyword whose AI Overview cited your site at its previous check and does not now opens an Action on the cited page. Both checks must have been read; failed checks are skipped, and a keyword with fewer than two read checks opens nothing. One refresh turns at most 50 keywords into Actions. Find them in [Actions](/agent/actions/).

## API and MCP

The REST API reads the list with `GET /projects/{project_id}/rank-tracking` and one keyword's history with `GET /projects/{project_id}/rank-tracking/keywords/{keyword_id}`. The MCP tool `read_rank_tracking` returns the same reads.
