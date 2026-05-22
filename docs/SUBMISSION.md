# Case study submission checklist

**Candidate:** Ekta Pant  
**Fork branch:** `case-study/settlement-attestation` (push this branch to your GitHub fork)

## Deliverables

| # | Deliverable | Location |
|---|-------------|----------|
| 1 | Forked repo (runnable) | Push branch; reviewers run commands below |
| 2 | 1–2 page memo | [`docs/MEMO.md`](./MEMO.md) |
| 3 | 5–10 min Loom | Script in memo §8; record against local `npm run dev` |

**Optional:** Export Cursor chat session and link in your email to Meaghan.

## Reviewer quickstart

```bash
git clone <your-fork-url>
cd greenroom-starter
git checkout case-study/settlement-attestation
npm install
npm run db:reset   # required — DB is generated, not committed
npm run dev
```

- Venue (booker): http://localhost:3000/shows  
- Agent portal: http://localhost:3000/portal  
- Coastal demo: http://localhost:3000/portal/sign/show_coastal_spell_dispute  

## What not to expect in the repo

- `.next/`, `node_modules/` — gitignored  
- `data/greenroom.db` — gitignored; created by `db:reset`  
- Real DocuSign API — simulated UI only  

## Email submission template

> Subject: Greenroom Applied AI PM — Ekta Pant  
>  
> Fork: [your-github-url]  
> Branch: `case-study/settlement-attestation`  
> Memo: `docs/MEMO.md` in repo  
> Loom: [your-loom-url]  
> Optional — build session: [cursor-export-link]
