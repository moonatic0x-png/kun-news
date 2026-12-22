# Setting up the daily routine in Claude Duet

Send Duet this message once:

> Every day at 07:00 Astana time, start a new Claude Code cloud session on my GitHub repository `kun-news`, in the environment called `kun-news`, with this task: "Prepare today's edition. Follow CLAUDE.md exactly. Open a pull request and stop. Do not merge."
>
> When the session finishes, open it and confirm that the pull request really exists and that its check has passed. Then message me The Brief headlines in Russian, how many more stories there are, anything the check asked me to look at, and the link to the pull request. If the session failed, tell me what went wrong instead.
>
> Never merge the pull request, push to main or publish anything yourself, even if I don't reply. I will merge it myself. If I ask for a change, pass it on to the same session.

To publish, open the link and tap **Merge**. Kün picks the edition up the next time someone opens the app, usually within a few minutes. To skip a day, do nothing.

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
```

## Taking an edition back

Open the merged pull request on GitHub, tap **Revert**, and merge the revert. Kün returns to the edition before it.
