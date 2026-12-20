# Rheo

Rheo builds the record behind a lab's inventions from the tools the lab already uses, so the handoff to the tech transfer office takes days instead of a last-minute hunt for missing files.

**Use it:** https://noahsafar.github.io/rheo/ (no install, no special access).

## The working MVP

The app at the link above runs the core flow on real files:

1. **Connect files.** Pick any folder on your computer (a synced OneDrive, SharePoint, Google Drive or Box folder works), or sign in to Microsoft 365 and pick a OneDrive folder. Rheo reads names, folders, sizes, dates and (from Microsoft 365) authors and links. It never opens or uploads what is inside a file.
2. **Name an invention** with a few words to look for, or by picking the folders that belong to it. Rheo previews how many files match.
3. **Confirm the weekly digest.** The best 12 suggestions, each saying why it matched. Confirm, skip, or fix the type and the person. The rest is grouped by folder so a whole folder can be settled at once. "Email this digest" drafts the email.
4. **See the record.** A readiness score against the seven things a disclosure needs, each gap with its fix, a dated timeline, a contributor ledger, and a warning with the patent deadline when something was made public.
5. **Disclose and export.** Yale Ventures' disclosure questions in plain words and in their form's order, prefilled from the record, saved as you type. Download a package: a printable disclosure, a records index (CSV) and structured intake data (JSON).
6. **Work log, slides and write-ups.** Members log work in a sentence; entries tagged to an invention become dated records on it. The same entries turn into a real PowerPoint for lab meeting, a weekly update that opens as an email to the PI, and a methods draft grouped by technique.
7. **Jobs.** The same entries become a member's job materials: a CV entry, a research summary, a cover letter paragraph, a short bio and a skills list, each one editable, copyable and downloadable. Only that person's own entries are used, and work on an invention with no disclosure package yet carries a warning to check with the PI before sharing it.
8. **Founding lab pilot.** The pilot page takes payment through a Stripe Payment Link.

No lab files handy? Choose "Try Rheo on a sample lab folder" on the first screen, or download the sample folder as a zip from the Files page and connect it like a real folder.

### Where data is saved

- With no settings, everything is saved in the browser (IndexedDB), up to 20,000 files per lab, and can be downloaded or restored from the Lab page.
- With Supabase settings, labs are saved in Supabase: people create an account with an email and password, the PI shares a lab code, and members join the same lab (up to 5,000 files per lab). "Only me" and "Me and the PI" work entries are hidden from other members in the app.

### Settings

Set these in `.env.production` (all are public values):

| Variable | Turns on | Set-up |
|---|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Accounts and shared labs | Run `supabase/schema.sql` once in the Supabase SQL editor. Under Authentication, Sign In / Providers, Email, turn off "Confirm email" (Supabase's built-in mailer only writes to the project's own team). |
| `VITE_MS_CLIENT_ID` | Microsoft 365 sign-in | Azure app registration, single-page application redirect `https://noahsafar.github.io/rheo/auth.html`, delegated permissions `User.Read` and `Files.Read.All`. |
| `VITE_PAYMENT_LINK`, `VITE_PRICE` | The pilot checkout button | In the Payment Link's settings, after payment, send people to `https://noahsafar.github.io/rheo/?paid=1`. Stripe's dashboard is the record of who paid. |

### Known limits

- The Disclose page and the export follow Yale Ventures' Confidential Invention Disclosure Form (checked against the live form, behind Yale sign-in, in December 2026), in its order. Each contributor's home address, citizenship and VA/HHMI answers are left to Yale's form.
- The digest email is drafted in your mail app; Rheo does not send email by itself.
- Job materials, the weekly update and the methods draft are assembled from what was logged, sentence by sentence. Nothing is rewritten or added, so they read as well as the entries do.
- A folder on a computer is re-read when you choose it again. Microsoft 365 folders have a "Check for new files" button.
- In a shared lab every member can read the lab's saved data through Supabase, so the "Only me" setting is a courtesy of the app, not a lock.

### Code and tests

- `src/app/` is the MVP app: `record.js` (matching, readiness, ledger), `jobs.js` (job materials from work log entries), `writeups.js` (weekly update and methods draft), `sources.js` (folder, Microsoft 365, sample), `outputs.js` (package, slides, digest email), `store.js` (browser or Supabase), `views/`.
- `npm test` checks the matching and readiness rules (`tests/record.test.js`) the job materials (`tests/jobs.test.js`) and the write-ups (`tests/writeups.test.js`).
- The earlier design prototype on a synthetic lab is still at [prototype.html](https://noahsafar.github.io/rheo/prototype.html), from `src/App.jsx` and friends.

How we chose this design is in [docs/solution-space.md](docs/solution-space.md).

The Versatilists: Bryn, Noah, Pola, Yuto.

## Run it

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
npm run dev
```

Then open the address it prints (usually http://localhost:5173).

`npm run build` makes a static site in `dist/` that can be hosted anywhere. Every push to `main` publishes it to GitHub Pages through `.github/workflows/pages.yml`.

## The design prototype

Everything below describes `prototype.html`, the clickable design on a synthetic lab.

### What the prototype shows

| Screen | What it demonstrates |
|---|---|
| Setup | Connect five tools read-only, index 1,200 records, name two inventions (about 10 minutes in real life) |
| Lab | Readiness score per invention, who has left, who is leaving |
| Invention | Readiness checklist, open items with fixes, timeline by contributor, contributor ledger, every record, and the pilot metric: share of records the lab can open without contacting someone who left |
| Weekly digest | 12 ranked matches to confirm or reject, including two false positives (about 5 minutes). Also shown as the Monday email the PI would get, with the same buttons |
| Handoffs | Offboarding for someone leaving, recovery for people who already left |
| Export | One-click disclosure package: readable document, records index CSV, structured intake JSON |

### Disclose an idea

The PI's main action, always one click away in the header. Six plain questions, one per screen: what the idea is, who worked on it, when it started, who has seen it, who paid for it, then check and send. Rheo fills in what it already knows from the lab's records, every question accepts "I'm not sure", and answers save as you go. The PI never gathers files: Rheo attaches the evidence and lists anything Yale Ventures may ask about. With "Suggest answers from the team's work entries" on, each question also shows suggestions drawn from what the team logged, linked to the entries they came from.

The PI's header has **Home** (what needs them this week), **Inventions**, **My lab** (people, lab meetings, deadlines, people leaving), **Funding**, **Jobs** and **New to the lab**. Members get **Home**, **Lab meetings**, **Deadlines**, **Jobs** and **New to the lab**, plus a **Log work** button. A round **+** button on every screen opens the same work entry form.

### Work log: what members get out of it

Members only keep logging if it pays off for them, so every entry feeds tools they use.

| Screen | What it does |
|---|---|
| Log work | Leads every home page. Only "What did you do?" is required; result, did it work, process used and time taken are optional and can be added later. Speak instead of typing. Each entry is shared with everyone in the lab, only the author and the PI, or only the author |
| Project pages | Date / What I did / Result rows, mine or the whole lab, with "Only show work similar to mine". Click a date to open the full entry |
| All entries | Filter by person, date, type of work, whether it worked, project and similar to mine |
| Rheo does it for you | Lab meeting slides (real PowerPoint, attach to your lab meeting), weekly update email, methods draft, help with what didn't work, project summary over time, grant preliminary data, and "Tell Rheo what you need" |
| Jobs | CV entry, research summary, cover letter paragraph, short bio and a skills list, from your own entries |
| New to the lab | Who's who, and per project: latest updates, how the lab does things and who to ask, what was tried and didn't work, open ideas. Built only from entries shared with the whole lab |
| Slack | Pick channels Rheo may read; messages about the work become suggested records. Log work with `/rheo` in any channel; post updates and slides back. The workspace is simulated |

Everything Rheo writes is built only from what the entries say. "Only me" entries never reach anyone else, the lab record or disclosure suggestions.

### Lab workspace: two kinds of account

Use **See Rheo as** in the dark strip at the top to switch between the PI and any lab member. In the real product the NetID sign-in decides this.

**Lab members see their own work, plus entries colleagues shared with the lab:**

| Screen | What it does |
|---|---|
| My work | Log an experiment, idea, protocol change or note in under a minute; confirm Rheo's matches on their own files; see their deadlines and lab meeting slots |
| My sources | Connect their own Google Drive by picking folders (Docs, Sheets and Slides included); photograph paper notebook pages and check the date and page before saving |
| Lab meetings | The schedule, plus uploading their own slides |
| My deadlines | Only what's assigned to them |

Pages for the whole lab show "Only the PI can see this page" to members.

**The PI sees everything:**

| Screen | What it does |
|---|---|
| Home | What needs the PI this week in plain words, each with one button; what's coming in from members this week and what's due in the next 30 days |
| People | Everyone's records, connections and pending confirmations; add a member and send an invite; open any member's page |
| Lab meetings | Who presents when, which decks are missing, past decks on file; schedule meetings |
| Deadlines | Grant reports, Yale Ventures disclosures, compliance, public-disclosure warnings and lab milestones; assign them to people |
| Inventions | Each invention's status and a Disclose button |
| Funding | Build a grant progress report draft from the record since the last report; see each disclosure's status |

Everything members add (log entries, notebook pages, slides) becomes a record on the invention, so it raises the readiness score. Try it: sign in as Tom Brandt, log a "New idea" on the sweat patch, then switch back to Elena and watch the score move from 57.

Google sign-in and email invites are simulated. Photo upload works for real, but the photos stay in your browser.

Use "Reset demo" in the footer to start over. Progress is saved in the browser.

## The synthetic lab

`scripts/generate-lab.mjs` writes `src/data/lab.json`. Run `npm run generate` after editing it.

- **Marsh Lab**, Biomedical Engineering. 8 members: 3 have left, 1 leaves in December.
- **1,200 records** across OneDrive, Teams, Outlook, LabArchives and Google Drive.
- **Invention 1, siRNA hydrogel** (starts at 78/100). Problems planted: 14 raw data files on a graduated student's personal Google Drive, a summer undergrad whose work exists only as a photo of a paper notebook page, a conference abstract and thesis chapter made public before any filing, and a postdoc leaving with records in a personal folder.
- **Invention 2, sweat lactate patch** (starts at 57/100). Problems planted: the idea's earliest record is unconfirmed, the CAD files sit in a departed student's account that is deleted in 48 days, funding is unconfirmed and no material transfer agreement is on file.

Resolving the open items on invention 1 takes it to 100. The pre-filing disclosure stays listed in the package on purpose: Yale Ventures needs to know about it either way.

## How it's built

- React 18 and Vite, plain CSS, no backend.
- `src/lib/record.js` turns files plus the PI's decisions into the readiness score, open items, ledger and digest.
- `src/lib/export.js` builds the disclosure package.
- `src/data/workspace.js` seeds lab meetings, deadlines, grants and members' Drive folders; `src/lib/workspace.js` holds what the lab adds and the access rules (`canSee`, `isPI`).
- `src/views/` has one file per screen; `src/components/` holds the timeline, readiness checklist, record row and export dialog.

## Not in v1

Rheo doesn't store files, replace the lab notebook or decide inventorship. It doesn't send messages either: it drafts them for the PI to send.

## Next

Pilot with one Yale lab against a baseline: time to file, follow-up requests per disclosure, share of records retrievable without contacting a former member, and members still logging and confirming after three months.
