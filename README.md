# Behind the News (خلف الخبر)

Live site: https://47-p.github.io/AI-Hack-for-Freedom-IIII/

A news app for Arabic-language readers. It groups the day's coverage of each story and shows how
outlets backed by different states and groups reported it: who covered it and who ignored it
(blindspots), what everyone agrees on and where they differ, the words each side chose, who each
side blames, how emotionally charged each article is, and when an outlet's own backer is part of
the story. The aim is to help readers see past their own echo chamber.

It currently follows 20 outlets in seven funder groups (Saudi, Qatari, Emirati, Iran and its
allies, Israeli, European, Independent), from the `Newest List` sheet of
`Updated Categories for the Pie Chart.xlsx`. Each outlet's group is set in `pipeline/config.py`.

## How it works

```
feeds (RSS / Google News)  ->  pipeline/collect.py   headlines from the last 48 hours
                           ->  pipeline/analyze.py   Claude groups headlines into stories,
                                                     then analyses each story's coverage
                           ->  pipeline/run.py       writes web/public/data/*.json
web/ (static React app)    <-  reads /data/outlets.json, /data/stories.json, /data/stories/<id>.json
```

There is no server or database. The site is static; a GitHub Action refreshes the data every
6 hours and commits it, and the Pages workflow then redeploys the site.

## Deploy

1. **GitHub Pages** (current): `.github/workflows/pages.yml` builds `web/` and publishes it on
   every push to `main` and after every news refresh. Pages must be set to
   Settings -> Pages -> Source: GitHub Actions. Vercel (`vercel.json`) and Netlify
   (`netlify.toml`) also work if you move hosts.
2. **Automatic news refresh**: in GitHub, open Settings -> Secrets and variables -> Actions and add
   a secret named `ANTHROPIC_API_KEY`. The `Refresh news data` workflow then runs every 6 hours
   (or run it by hand from the Actions tab). Optional: set a repository variable `NEWS_MODEL` to
   use a different Claude model (default `claude-opus-5-5`).

Cost: each refresh makes one grouping call and up to 16 analysis calls; stories whose articles
have not changed reuse cached results.

## Run locally

```
pip install -r requirements.txt
python -m pipeline.run            # needs ANTHROPIC_API_KEY
cd web && npm install && npm run dev
```

`python -m pipeline.run --offline` makes no API calls: it writes each pending Claude request to
`data/cache/requests/` (with the path its answer belongs at) and builds from whatever is cached.

## Outlet data

| File | What it is |
|---|---|
| `data/outlets_master.xlsx` | Master list of 106 outlets. **Edit this one.** |
| `data/outlets.json` | The master list as JSON. Regenerate with `python scripts/export_outlets.py`. |
| `data/outlets_ar.json` | Arabic owner, status and notes for the 20 outlets in the app. |
| `pipeline/config.py` | Which outlets the app follows and the feeds it reads for each. |

Each outlet has a **camp** (whose line it follows) and a **control** type (how the backer holds
it). Labels describe ownership and funding, not accuracy. Definitions are on the `Label guide`
sheet of the master workbook.
