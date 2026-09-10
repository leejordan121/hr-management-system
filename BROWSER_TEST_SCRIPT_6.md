# HR Management System — Browser QA Test Script 6 (Projects/Tasks, Goals/Reviews, Helpdesk, Skills/Training, Company Settings)

Hand this whole file to a Claude agent that has browser/computer-use access.
This is a follow-up to Scripts 1–5, none of which touched any of these five
areas at all: Projects & Tasks, Goals & Performance Reviews, Helpdesk,
Skills & Training, and the Company Settings pages (Branches, Departments,
Shifts, Leave Types, Holidays, Policies, Announcements). Follow each case's
"Steps" exactly and compare against "Expect". Note PASS/FAIL for each, with
a one-line note on any FAIL. Don't stop after one failure — note it and
keep going.

## Setup

- **App URL**: `http://localhost:3000` (fall back to `http://localhost:3003`
  if 3000 doesn't load a "Sign in" page).
- Reuse the same Company A test accounts from Scripts 2–5:

| Role | Email | Password |
|---|---|---|
| `company_admin` | `admin.compa@test.com` | `TestPass1234` |
| `hr` | `hr.compa@test.com` | `TestPass1234` |
| `manager` | `manager.compa@test.com` | `TestPass1234` |
| `employee` | `employee.compa@test.com` | `TestPass1234` |

- Eddie Employee should still report to Mona Manager per earlier scripts'
  setup — if that's been undone, redo it first (Employees → Eddie
  Employee → Manager → Mona Manager → save).

---

## Suite 1 — Projects & Tasks

**1.1 — Create a project**
Steps: Log in as `employee.compa@test.com`. Go to `/projects`, click "New
project". Fill in a Name, leave the rest default, submit "Create
project".
Expect: New project appears, and — since no Owner was picked (that field
is admin/hr-only) — Eddie is the owner by default.

**1.2 — Non-admin/hr can't reassign project ownership**
Steps: Still in that same "New project" dialog (open a fresh one), check
the Owner field.
Expect: No "Owner" field is shown/editable for a plain employee — only
company_admin/hr should see it. (If you're testing as company_admin/hr
instead, confirm the Owner field IS visible and selectable there.)

**1.3 — Create a task assigned to self**
Steps: As Eddie, go to `/tasks`, click "New task". Fill in a Title, pick
the project from 1.1, submit "Create task".
Expect: New task row appears in Eddie's My Tasks list, linked to that
project.

**1.4 — Task shows up on the project detail page**
Steps: Go back to `/projects`, open the project from 1.1.
Expect: The task from 1.3 appears in the project's read-only Tasks table
(title, assignee, priority, status all visible).

**1.5 — Manager assigns a task to a direct report**
Steps: Log in as `manager.compa@test.com`, go to `/tasks/team`, click "New
task". Pick Eddie as Assignee, fill in a Title, submit.
Expect: New task appears in Team Tasks, assigned to Eddie — and shows up
in Eddie's own `/tasks` list when he logs in.

**1.6 — Change task status inline**
Steps: As Eddie, on `/tasks`, use the status dropdown on any task row to
move it from "To do" → "In progress" → "Done" (or equivalent labels).
Expect: Each change applies immediately with no separate save button and
no error.

---

## Suite 2 — Goals & Performance Reviews

**2.1 — Employee sets their own goal**
Steps: As Eddie, go to `/goals`, click "New goal". Fill in a Goal title,
Target "10", submit "Create goal".
Expect: New goal appears with 0% progress.

**2.2 — Employee updates their own goal progress**
Steps: On that goal's row, change the progress to 50% and status to "In
Progress", then click the confirm/checkmark button to save.
Expect: Saves without error; progress bar/value reflects 50%.

**2.3 — Manager assigns a goal to a report**
Steps: As Mona Manager, go to `/goals/team`, click "New goal", pick Eddie
as Employee, fill in a title, submit.
Expect: New goal appears in Team Goals for Eddie.

**2.4 — Employee can't edit a goal assigned by someone else's team view**
Steps: As Eddie, check `/goals` for the goal from 2.3.
Expect: It appears there too (it's his goal), and he CAN update its
progress from his own My Goals page — confirm this works normally (not a
permissions error), since the goal belongs to him regardless of who
created it.

**2.5 — Manager creates a draft performance review**
Steps: As Mona Manager, go to `/reviews/team`, click "New review". Pick
Eddie, a Review period (e.g. Quarterly), period start/end dates, set a
few star ratings, add a comment, submit "Create draft".
Expect: New review appears with status "Draft" — not yet visible to
Eddie (check `/reviews` as Eddie in a separate step to confirm it's NOT
there yet).

**2.6 — Submitting the review makes it visible to the employee**
Steps: As Mona, on that draft review's row menu, click "Submit".
Expect: Status changes to "Submitted". Log in as Eddie, check `/reviews`
— the review now appears.

**2.7 — Employee adds their own comment to a submitted review**
Steps: As Eddie, click into the submitted review. Type something into
"Your comments", click Save.
Expect: Saves successfully; ratings and manager comments remain read-only
to him (he can only edit his own comment field).

---

## Suite 3 — Helpdesk

**3.1 — Submit a ticket**
Steps: As Eddie, go to `/helpdesk`, click "New ticket". Pick a Category
(e.g. "IT"), fill in a Title and description, submit "Open ticket".
Expect: Redirects to the new ticket's detail page; status shows "Open".

**3.2 — HR sees and can respond to the ticket**
Steps: As `hr.compa@test.com`, go to `/helpdesk/review`, find that ticket,
open it. Assign it to yourself (or any admin/hr user) via the assignee
select. Change status to "In Progress". Type a reply and send it.
Expect: Assignee and status updates apply without error; the reply
appears in the thread.

**3.3 — Employee sees the reply and can respond**
Steps: As Eddie, open the same ticket from `/helpdesk`.
Expect: HR's reply is visible. Eddie can type and send his own reply
(ticket isn't closed yet).

**3.4 — Employee closes their own ticket**
Steps: As Eddie, click "Close ticket" on that ticket.
Expect: Status changes to "Closed". Trying to reply now should be
blocked with a "This ticket is closed" message (or the reply box should
be disabled/hidden).

**3.5 — Reopening works**
Steps: As Eddie, click "Reopen" on the closed ticket.
Expect: Status returns to an open state, and replying works again.

---

## Suite 4 — Skills, Certifications & Training

**4.1 — Admin adds a skill to the company catalog**
Steps: As `company_admin`/`hr`, go to `/company/skills-certifications` →
"Skills catalog" tab, click "New skill". Name it, pick a Category, submit
"Create skill".
Expect: New skill appears in the catalog.

**4.2 — Employee adds that skill to their own profile**
Steps: As Eddie, go to `/skills-certifications` → Skills tab, click "Add
skill" (should now be enabled since a skill exists). Pick the skill from
4.1, set Proficiency to "Intermediate", submit.
Expect: Skill appears on Eddie's profile with that proficiency level.

**4.3 — Employee adds a certification**
Steps: Still as Eddie, go to the Certifications tab, click "New
certification". Fill in Name and Issuing organization, submit "Add
certification".
Expect: New certification appears in the list.

**4.4 — Admin creates a training course**
Steps: As `company_admin`/`hr`, go to `/company/training` → Courses tab,
click "New course". Fill in Course name, Instructor, Provider, submit
"Create course".
Expect: New course appears in the list.

**4.5 — Employee enrolls and completes training**
Steps: As Eddie, go to `/training`, find that course, click "Enroll".
Then click "Mark complete", fill in a Completion date, submit.
Expect: Enrollment succeeds, then shows as completed with the date you
entered.

**4.6 — Admin can enroll someone directly**
Steps: As `company_admin`/`hr`, go to `/company/training` → Training
records tab, pick the course and an employee, click "Enroll".
Expect: New enrollment record appears for that employee without them
having to self-enroll.

---

## Suite 5 — Company Settings CRUD Smoke Test

For each row below, log in as `company_admin` (or `hr`), go to the route,
click the create button, fill in the minimum required fields, and submit.
Confirm the new item appears in the list with no error. Then, as
`employee.compa@test.com`, visit the same route and confirm the create
button is absent/disabled (read-only view) for every one of these except
Policies, which should redirect a plain employee away entirely.

| Page | Route | Create button |
|---|---|---|
| Branches | `/company/branches` | "New branch" |
| Departments | `/company/departments` | "New department" |
| Shifts | `/company/shifts` | "New shift" |
| Leave Types | `/company/leave-types` | "New leave type" |
| Holidays | `/company/holidays` | "New holiday" |
| Policies | `/company/policies` | "New policy" |
| Announcements | `/company/announcements` | "New announcement" |

**5.1–5.7** — one PASS/FAIL per row above for the admin-side create.
**5.8** — one PASS/FAIL confirming employees get a read-only view (no
create button) on Branches/Departments/Shifts/Leave Types/Holidays/
Announcements.
**5.9** — PASS/FAIL confirming `/company/policies` redirects a plain
employee away entirely (unlike the others, which just go read-only).

---

## Reporting back

Summarize as a table: Suite | Pass count | Fail count | notes. For every
FAIL, give exact reproduction detail — the role used, the exact page/
button, and what you saw instead of what was expected. Flag anything in
Suite 5.8/5.9 that fails as **high severity** if a plain employee can
actually create/edit company settings data — that would be a real
permission gap, not cosmetic.
