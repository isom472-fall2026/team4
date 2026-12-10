# Phase 6 delivery note

*The Phase Lead for phase 6 writes this note, during phase 6 — not afterwards, and not by
whoever is free at the end.*

**Phase Lead:** Hamad Behbehani

## What was delivered

At the public address (https://isom472-fall2026.github.io/team4/), students can report a listing and the library can moderate the exchange and see how it is used:

- A student who opens someone else's listing can report it with a reason. An empty reason is refused, and a student cannot report the same listing again while the first report is open.
- The library admin has a **Reports** tab with the open reports, oldest first, and can **resolve** a report; a resolved report leaves the tab.
- On **Moderation** (Admin → Moderation), the admin sees every listing with the seller's name, course, status, whether its edition is verified and how many open reports it has, and can filter by status. The admin can **remove** a listing with a reason (its open requests are cancelled) and **restore** a listing the library removed. A listing the seller withdrew cannot be restored by the library.
- A **Moderation log** lists every removal, restoration and resolved report, newest first. A student who opens it sees only the rows about his own listings.
- On **My listings**, a seller sees "Removed by the library" with the reason, or "Withdrawn by you".
- Three analytics pages for the library: **Textbook sales** answers the analytics question owed from Phase 5 ("Which textbooks sell fastest, and which never sell?", #170); **Exchange activity** gives listings created, exchanges completed and active sellers and buyers for a semester; **Student savings** estimates what students saved compared with buying new.

Database changes this phase, each in db/schema.sql and as a separate file run in Supabase by the Data Lead after it was tested on a local copy of the schema: db/changes/53-one-open-report.sql, 59-remove-listing.sql, 65-resolve-report.sql and 62-restore-listing.sql.

## Who did what

| Name | Stories |
|---|---|
| Hamad Behbehani | #65, #62, #170 (in place of Salem Alsabah); Phase Lead; Data Lead — ran the four database changes in Supabase; accepted #59 and #55; README and backlog updates; wrote the Phase 2 plan revisit in the ledger; pitch: ask.md (#198) and the first summary.md (#201) |
| Abdullah Alrashidi | #59, #55; Client Lead — accepted #53, #57, #65, #62, #66, #68, #170, #70 and #72; reviewed and merged #171, #173 and #177; pitch: the try-it path and how-it-was-built sections of summary.md (#203) |
| Abdullah Alhouli | #53, #57; started #72, which moved to Yousef because his laptop could not push the branch; reviewed and merged teammates' pull requests; pitch: numbers.md (#199) |
| Yousef Alfarhan | #66, #68, #70 (in place of Salem Alsabah), #72 (in place of Salem Alsabah, then Abdullah Alhouli); reviewed and merged teammates' pull requests; pitch: roles.md (#200) and the README links (#202) |
| Salem Alsabah | No story this phase: he could not sign in to GitHub (two-factor authentication). His three stories (#70, #72, #170) were reassigned, and each reassignment is written in its issue. He has no commit in docs/pitch/ either |

## Links to the stories

*The full story list at this tag is saved in ../backlog.md — do not repeat it here.*

- #53 — Student reports a listing (PR #172)
- #59 — Admin removes a listing with a reason (PR #174)
- #57 — Admin sees open reports first (PR #176)
- #65 — Admin resolves a report (PR #178)
- #62 — Admin restores a removed listing (PR #180)
- #66 — Admin sees the moderation log (PR #182)
- #68 — Seller sees why a listing was removed (PR #184)
- #55 — Admin moderation dashboard (PR #186)
- #170 — Which textbooks sell fastest and which never sell (PR #188)
- #70 — Exchange activity numbers (PR #190)
- #72 — Estimated student savings (PR #192)

## The tag cut for this phase

`phase-6`

<!-- Created by the Phase Lead — steps in ../how-we-work.md#how-to-create-the-tag. The tag is what gets graded — anything pushed after it does not
     count for this phase. -->

## Anything not finished, and where it went

- All eleven Phase 6 stories are merged, each with its ledger row. The analytics feature owed from Phase 5 is #170.
- Pitch materials for demo day are in docs/pitch/ and linked from the README: summary.md in English and Arabic (#201, #203), ask.md (#198), numbers.md with a source for each figure (#199) and roles.md (#200, README links #202). No screen recording was made.
- Owed from Phase 5 and done this phase: the Phase 5 and Phase 6 tables in ../backlog.md (PR #194), and "Did the plan hold?" under the plan in ../finops-ledger.md (PR #195).
- Not fixed, not planned: on Incoming requests the seller still sees Accept on a request for a listing he has withdrawn; accepting it leaves the listing removed instead of reserved. Found while reviewing #45 in Phase 5; no bug issue was opened.
- Not fixed, not planned: the listings policy lets a seller change the status of his own listing directly in the database, so a listing the library removed could be set back to available without the Restore button. Found while building #62.
- Not fixed, not planned (from Phase 5): a location the admin made inactive cannot be added again under the same name (#74), and the database does not refuse a request for an inactive location (#75).
- Test data: the listings used to test #59, #62 and #68 were deleted after their acceptance, and their moderation_log rows went with them, so the moderation log is empty at the tag. The README says so. One report on MKT 101 ("Test data: …") was added in the SQL editor, not through the page, to test #57 and #65.

## Checklist

- [ ] Every story marked done this phase works at the public address: https://isom472-fall2026.github.io/team4/
- [x] Each story was merged through a pull request with `Closes #n` and an AI-Assisted line.
- [x] The Client Lead accepted each story in its issue before the merge, from his own account; for #59 and #55, which he built himself, Hamad accepted instead. A written review was approved by a team member who did not build the story, and that reviewer merged it.
- [x] Every Phase 6 story has a missing-value and a wrong-value criterion that names the column and the message the user sees.
- [x] `docs/finops-ledger.md` has a Phase 6 row for each of the eleven stories, and the Phase 2 plan is revisited.
- [x] `docs/backlog.md` has the Phase 5 and Phase 6 tables.
- [x] The pitch materials (summary, ask, numbers sheet, roles) are merged in `docs/pitch/` and linked from `README.md`.
- [x] `README.md` shows Phase 6 as next due, and the test-account data matches what is in Supabase (PR #196).
- [ ] The board matches the git log: the eleven Phase 6 stories are closed and in Done.
- [ ] Tag `phase-6` on `main` after the last merge.

## What went wrong, and what we changed

- **No story was sent back** by the Client Lead, for the fourth phase running. Every story he tested met its criteria; we did not open a bug for the Accept-on-a-withdrawn-listing problem above, which would have been one.
- **Acceptance not on the branch:** localhost would not open on the Client Lead's laptop. For #53 he accepted on the change in PR #172 and confirmed on the running system after the merge, in a second comment. For later stories he tested on a teammate's laptop. Some criteria depend on data we do not have (for example a completed exchange priced above the list price, for #72); they were checked in the code and in test cases, not on real data.
- **Commit messages:** #174 reached main as "eat(moderation): …" — the commit lost its first letter and the title was not retyped at the squash. On #57 the branch commit lacked "feat(reports):" and on #171 the GitHub editor's default message was used; both were corrected when squashing. From #59 on, the commit command is pasted, not typed.
- **Merges:** some pull requests were squashed and some merged with a merge commit; the branch commit inside is in the team format either way.
- **Reassignments:** Salem could not sign in (two-factor authentication), so #170 went to Hamad, #70 to Yousef and #72 to Abdullah Alhouli. Abdullah's laptop pulled and pushed without error but nothing reached GitHub, and his #72 branch was built on an old main, so #72 was redone by Yousef from the current main. Each change is written in its issue.
- **Late and uneven pace:** three stories were merged on 5 December, five on 7 December and three on 9 December, the day the phase was due; none on 6 or 8 December.
- **AI use:** for #170, #70 and #72, Claude wrote the page code and checked it, and Gemini Flash only created the files from it; the SQL for #53, #59, #65 and #62 was written and tested by Claude. Each PR's AI-Assisted line and each ledger row says so.
