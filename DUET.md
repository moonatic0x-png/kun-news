# How Claude Duet publishes Kün's news

Duet runs a cloud task called **Kün daily edition** three times a day, at 06:44, 12:44 and 18:44 Astana time. Each time it starts a Claude Code session on `kun-news`, which follows `CLAUDE.md` and opens a pull request. GitHub checks and publishes it. Nobody has to confirm or merge anything.

The task's times and wording can be changed at [claude.ai/code](https://claude.ai/code) under scheduled tasks. If Duet ever asks you to confirm an edition, send it this:

> Never ask me about an edition. Everything that passes the check is already approved, and GitHub merges it by itself. Just send me a short report afterwards.

## Automatic publishing

When the check passes, GitHub merges a pull request that comes from this repository, is titled `Edition YYYY-MM-DD` and changes only `edition.json`. Kün shows it within about 5 minutes. A change to anything else, such as the rules or the checker, still needs you.

To switch it off, open the repository on GitHub, then **Settings → Secrets and variables → Actions → Variables**, and change `AUTO_PUBLISH` to `off`. Change it back to `on` to resume.

## The cloud environment

At claude.ai/code, add an environment called `kun-news` with **Limited** network access and these allowed domains:

```
tengrinews.kz
*.tengrinews.kz
*.kursiv.media
nur.kz
*.nur.kz
inbusiness.kz
*.inbusiness.kz
digitalbusiness.kz
*.digitalbusiness.kz
kapital.kz
*.kapital.kz
astanatimes.com
*.astanatimes.com
zakon.kz
*.zakon.kz
forbes.kz
*.forbes.kz
gov.kz
*.gov.kz
primeminister.kz
*.primeminister.kz
nih.gov
*.nih.gov
nhs.uk
*.nhs.uk
who.int
*.who.int
nasa.gov
*.nasa.gov
noaa.gov
*.noaa.gov
esa.int
*.esa.int
rmg.co.uk
*.rmg.co.uk
arxiv.org
*.arxiv.org
nobelprize.org
*.nobelprize.org
un.org
*.un.org
unesco.org
*.unesco.org
worldbank.org
*.worldbank.org
imf.org
*.imf.org
oecd.org
*.oecd.org
europa.eu
*.europa.eu
ourworldindata.org
*.ourworldindata.org
nature.com
*.nature.com
science.org
*.science.org
theconversation.com
*.theconversation.com
smithsonianmag.com
*.smithsonianmag.com
si.edu
*.si.edu
loc.gov
*.loc.gov
bbc.com
*.bbc.com
bbc.co.uk
*.bbc.co.uk
reuters.com
*.reuters.com
apnews.com
*.apnews.com
webarchive.library.unt.edu
```

The sites from `nih.gov` down are for the articles that aren't news.

## Taking an edition back

Open the merged pull request on GitHub, tap **Revert**, and merge the revert. Kün returns to the edition before it.
