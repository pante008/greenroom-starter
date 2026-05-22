# Greenroom Applied AI PM — Submission Memo

**Author:** Ekta Pant  
**Date:** May 2026  
**Role:** Applied AI PM case study — The Crescent (650 cap, Nashville)

---

## 1. The slice (and what I did not build)

**Slice:** *Interpretation lock at offer + transparent settlement walkthrough at show close* — a tightly coupled pair.

| Adjacent problem | Why not this slice |
|------------------|-------------------|
| Deal modeling / CRM at booking | Needed only enough structure to lock terms, not replace Mariana’s prose |
| Real-time prediction | Doesn’t stop the 2am spreadsheet or the $720 email fight |
| Full dispute resolution / revisions | Coastal’s $720 concession is narrative; I flag it, don’t rebuild legal workflow |
| Post-show agent email | Replaced by agent portal sign-off on the same worksheet |

**What I built:** (1) Settlement engine + worksheet for all five standard deal types; (2) **Agent portal (DocuSign simulation)** where agents sign template + recoup policy before the show; (3) Venue app where post-sign settlement is **math on actuals only**.

---

## 2. Problem (evidence)

- **Mariana** settles ~40% of shows in Google Sheets because Greenroom only calculated flat and % of gross (`/reports` ~63% “unsupported”).
- **Coastal Spell** (Mar 14, 2025): $5k vs 80% net, $2.5k expense cap, $900 marketing recoup → **$11,565** vs **$12,285** = **$720** dispute (`data/dispute-thread.md`). Same prose, two reads; no binding sign-off at offer.
- **Data breadcrumb I designed for:** disputed status + positive TM sign-off (e.g. Briar Road) — badge lies; product must surface sign-off vs status (`lib/settlementReadiness.ts`).
- **Pri’s frame** (`data/ceo-memo.md`): completeness ↑, craft ↓. This slice moves craft without a new data platform.

---

## 3. Solution

### Venue app (booker — Mariana at 2am)

- **Templates** per deal type (`lib/settlementTemplates.ts`) — formula + locked fields called out.
- **Worksheet** (`lib/dealMath.ts`, `components/settlement/settlement-workspace.tsx`) — step waterfall, bonuses, expense cap, recoups.
- **Readiness flags** — hospitality over cap, prose vs structured drift, unsigned offer, disputed + positive sign-off.
- **Recoup policy radios** — only when offer is **unsigned** and deal is vs / % net / door with recoups + cap and reads **differ** (or marketing recoup in notes). Not on flat / % gross.
- Booker **cannot** lock contract terms; banner links to agent portal.

### Agent portal (DocuSign simulation)

- `/portal` — inbox (pending vs signed).
- `/portal/sign/[showId]` — agent selects binding recoup policy (when required), agrees, signs; stores envelope id + `settlement_recoup_policy`.
- `/portal/settlement/[showId]` — post-show acknowledgment of worksheet total (after offer signed).

**Coastal Spell** is intentionally **unsigned** in seed so reviewers live the fix: sign in portal → settle → total locked to chosen policy.

---

## 4. Design choices & trade-offs

| Choice | Rationale | Cost |
|--------|-----------|------|
| Lock at **offer** (portal), not at settle | Dispute is interpretation, not ticket count | Agents must sign before show; ops change |
| Separate portal vs venue app | Booker can’t impersonate agent (realistic permissions) | Two surfaces to maintain |
| Simulated DocuSign vs API | 6–8 hr scope; proves flow | Not legally binding; no WME SSO |
| All 5 deal types in calculator | Matches “63% unsupported” pain | Exotic vs (walkout, ratchet) still partial |
| Flat ignores expenses in hero $ | Matches how rooms pay guarantee | Expense card is P&L reference only |
| `npm run db:reset` required | Schema + seed are source of truth; DB not committed | Extra step on clone |

**Alternatives considered:** (a) only fix Coastal in a one-off rules engine — rejected, not scalable; (b) force booker to pick recoup policy at 2am — rejected, repeats dispute dynamics; (c) full deal builder at booking — rejected, scope.

---

## 5. What I cut

- Real DocuSign / HelloSign integration and agent authentication  
- Persisting worksheet back into settlement on “submit” + revision types for concessions  
- Every vs variant as its own template (walkout, tier ratchet, vs-gross)  
- Comp-driven gross adjustments in calculator  
- CEO dashboard for attestation compliance (described, not built)

---

## 6. How I would validate

| Signal | Method |
|--------|--------|
| Dispute rate on vs / % net | A/B: attestation required vs control; target −25% in 90 days |
| Time to draft settlement | Mariana timed tasks; target &lt;15 min on vs (from ~45) |
| Agent pushback | Interviews with 3 agents (Daniel archetype); “would you sign at offer?” |
| Wrong-policy disputes | Support tickets tagged “recoup interpretation”; should →0 for new shows |
| Adoption | % cap-bearing deals with envelope before show date; target ≥85% |

**Leading indicator:** offers sent to portal within 48h of verbal confirm.

---

## 7. What I’d ship next (90 days)

1. DocuSign API + WME agent login; block “mark settled” if envelope missing on ambiguous deals.  
2. Deal-term picker at offer (template + structured fields) with prose override audit log.  
3. Settlement submit writes `calculation_json` + revision workflow (Coastal $720 as `concession` type).  
4. Reports: disputed rate by “unsigned at settle” vs signed.

---

## 8. Reproduce & demo (Loom script)

```bash
npm install && npm run db:reset && npm run dev
```

| Step | URL / action |
|------|----------------|
| 1 | `/reports` — craft gap |
| 2 | `/shows/show_coastal_spell_dispute` — unsigned banner |
| 3 | `/portal/sign/show_coastal_spell_dispute` — sign inside or outside cap |
| 4 | `/shows/show_coastal_spell_dispute/settle` — worksheet matches locked policy |
| 5 | `data/dispute-thread.md` — contrast with $720 thread |
| 6 | `/shows/show_0000/settle` — flat baseline |

**Assumption called out:** Illustrative totals at offer use current expense actuals; post-show uses same engine on final actuals.

---

## 9. AI use (process)

Built with Cursor: exploration of seed/dispute thread, iterative `dealMath`, portal flow after audit of “booker locks terms” flaw. AI accelerated implementation; slice choice, attestation model, and cuts were human-driven against the brief and transcripts.
