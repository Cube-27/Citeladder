---
title: 'Alerts'
description: 'Get an email or a Slack message when visibility drops, a competitor appears or a run fails.'
group: 'Start here'
order: 35
updated: '2026-12-05'
---

**Settings → Alerts** chooses what each project alerts on and who hears about it. Alerts are checked when a run, probe, crawl, Customer voice research or crawl-log refresh finishes, from the results it saved; checking never starts a run or spends credits.

## Choose the rules

Each rule has a switch. Four take a threshold you can edit:

| Rule                                    | Fires when                                                                                     | Default   |
| --------------------------------------- | ---------------------------------------------------------------------------------------------- | --------- |
| **Visibility dropped**                  | the visibility score falls by at least the threshold against the previous run of the same kind | 10 points |
| **Share of voice dropped**              | your share of voice falls by at least the threshold                                            | 10 points |
| **Negative sentiment rose**             | the share of negative mentions of your brand rises by at least the threshold                   | 15 points |
| **AI crawler errors**                   | at least this share of AI crawler requests on the latest day returned an error                 | 20%       |
| **New competitor**                      | a run finds competitors you have not reviewed yet                                              |           |
| **Fact contradicted**                   | an AI answer contradicts one of your brand facts                                               |           |
| **New objection**                       | a market probe or Customer voice research finds a new objection                                |           |
| **Log source stalled**                  | a crawl-log source stops sending                                                               |           |
| **Run, probe or Customer voice failed** | a run ends failed                                                                              |           |
| **Crawl failed**                        | a Site Health crawl fails                                                                      |           |

Every rule starts on. A finding is alerted once: running the same check again does not repeat it.

## Choose recipients

**Recipients** lists the workspace members; tick who gets email for this project. **Send alerts to Slack** sends the project's alerts to the workspace's Slack channel once a webhook is set. With no recipients, nothing is sent. **Save** keeps rules and recipients together.

## Connect Slack

Owners and admins paste a Slack incoming-webhook URL (it starts with `https://hooks.slack.com/services/`) under **Slack webhook**. It is stored encrypted and never shown again; the screen only says whether one is set. **Remove webhook** disconnects it for every project in the workspace.

[Workspaces and access](/workspaces/)
