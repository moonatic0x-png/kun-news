# Setting up the daily routine in Claude Duet

Send Duet this message once:

> Every day at 07:00 Astana time, start a new Claude Code cloud session on my GitHub repository `kun-news`, in the environment called `kun-news`, with this task: "Prepare today's edition. Follow CLAUDE.md exactly. Open a pull request and stop. Do not merge."
>
> When the session finishes, open it and confirm that the pull request really exists and that its check has passed. GitHub publishes the edition by itself a minute or two later. Wait for that, then message me: whether it was published, The Brief headlines in Russian, the title of the new article that isn't news, any story that makes an accusation, anything the check asked to look at, and the link to the pull request. If the check failed, ask the same session to fix it, twice at most. If it still isn't published, tell me why.
>
> Never merge the pull request, push to main or change the repository's settings yourself. If I ask for a change to a published edition, have the session open a new pull request with the same title.

## Automatic publishing

When the check passes, GitHub merges a pull request that comes from this repository, is titled `Edition YYYY-MM-DD` and changes only `edition.json`. Kün shows it within about 5 minutes. Anything else waits for you to tap **Merge**.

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

The sites from `nih.gov` down are for the daily article that isn't news.

## Taking an edition back

Open the merged pull request on GitHub, tap **Revert**, and merge the revert. Kün returns to the edition before it.
