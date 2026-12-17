# What do I do first? — design note

## The 3 questions (10 am, opening the tracker)
1. **What is late or stuck right now?** (overdue, blocked)
2. **What is due today?**
3. **What is mine?** (and what is waiting on a client, so I'm not the one holding it)

## What changed
- **Moved:** the page now answers by position. Four count tiles (Late, Blocked, Due today, With client) sit on top; below them work is grouped Late → Blocked → Due today → Next 7 days → Later. Done is last and collapsed.
- **Grouped:** one list became urgency groups. Inside a group, rows sort by priority, then due date. An overdue blocked job sits in Late and still carries a purple Blocked chip, so nothing is counted twice.
- **Made louder / quieter:** only Late, Blocked and Today get a coloured rail and coloured due text. "3 days late" is words, not just colour. Only Urgent/High priority is shown; normal and low are the default, so they no longer take a column.
- **Merged:** Client + Brand + Type + ID collapse into one grey meta line. Owners are avatars with full names on hover. The table header is gone because groups carry the meaning.
- **Added filters:** Owner, Client, search, and the tiles themselves are toggles. Tile counts follow the owner/client filter, so picking "me" answers question 3 in one click.
- **Removed:** nothing the person needs. Every field is still on screen or one hover away. No new data fields were added; buckets and days-late are computed from `today` and `due`.

## States
Normal, Empty and Overloaded (data repeated 5×, ids suffixed) switch at the bottom of the page or with `?state=empty` / `?state=overloaded`. Each group shows 20 rows then "Show all N", so 250 jobs stay scannable. Fetch failure has its own message.

## Themes / devices
Light and dark follow the system; the Theme button cycles auto/light/dark. Under 860px the sidebar hides, tiles go 2×2 and rows stack into cards.

## AI use
Claude helped plan the layout, wrote the first pass of the HTML/CSS/JS and the grouping logic. I (the author) should review everything, check the layout in a real browser on a phone, and tune the copy before submitting.
