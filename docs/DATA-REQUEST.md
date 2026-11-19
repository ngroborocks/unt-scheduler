# What to ask UNT for

The registrar's Fall 2026 listing ([`data/fall-2026-class-listings.xls`](../data/fall-2026-class-listings.xls)) gave us 12 columns.
Verified exhaustively: one sheet, 12 columns, **zero** time-shaped or day-pattern
values anywhere in the file. The times genuinely aren't in it.

## What we have vs. what the app needs

| Field | In the file? | What breaks without it |
|---|---|---|
| Subject, Catalog, Section | ✅ | — |
| Course title | ✅ | — |
| Instructor name | ✅ | — |
| Enrollment / capacity | ✅ | — |
| Delivery mode | ✅ | — |
| Session | ✅ | — |
| **Meeting days** | ❌ | **No conflict detection. No auto-generate. This is the whole product.** |
| **Start / end time** | ❌ | **Same** |
| **Building + room** | ❌ | Can't judge back-to-back classes across campus |
| **Class Number (CRN)** | ❌ | No stable key across terms; can't hand students something to register with |
| **Credit hours** | ❌ | Credit counter and the TAMS 12-hour minimum can't be checked |
| **Component** (LEC/LAB/REC) | ❌ | Can't tell a lecture from its lab |
| **Component linkage** | ❌ | Can't build "lecture + lab" enrollment bundles, which is how many UNT courses actually work |
| Part-of-term start/end dates | ❌ | 8-week classes look like 16-week ones |
| Waitlist count / status | ❌ | Can't warn that a section is effectively closed |

The top four in bold are the difference between "course browser" and "schedule
builder."

## Priority order, if they can only do some

1. **Meeting days + start/end times** — nothing else matters as much
2. **Class Number (CRN)** — the stable identifier
3. **Credit hours**
4. **Building + room**
5. **Component + which sections enroll together**
6. Part-of-term dates, waitlist counts

## Who to ask

**Start with whoever sent the file.** They already ran this report; adding
columns to an existing query is a much smaller ask than a new report, and they
know exactly which system it came from. Reply on that thread.

If that's a dead end, in rough order:

- **Office of the Registrar** — owns the schedule of classes. This is the
  authoritative source and almost certainly where the file came from.
- **Data, Analytics and Institutional Research (DAIR)** — runs institutional
  reporting and standing data extracts. The right office if you want something
  *recurring* rather than a one-off.
- **ITSS / Enterprise Applications** — the people who could expose a feed or
  API rather than a spreadsheet. Ask only after you know the data owner agrees.

Find current contacts through unt.edu's directory rather than guessing an
address — these change.

**On formal records requests:** UNT is a public institution, so Texas Public
Information Act requests are available. Don't lead with one. The class schedule
is already published; a legal-sounding request turns a five-minute favor into a
routed, deadlined process and makes the person who would have just helped you go
through their general counsel. Keep it as a last resort, and only if a normal
ask is refused outright.

## Draft email

> **Subject:** Follow-up on the Fall 2026 class listing — a few more columns?
>
> Hi [Name],
>
> Thank you for sending the Fall 2026 class listing — it's already been useful.
>
> I'm a TAMS student building a schedule planning tool for UNT students. It
> takes the courses someone needs and finds the combinations that fit without
> overlapping, so students can compare options before registration opens.
> Everyone still registers in myUNT; this is only for planning.
>
> The listing I have includes subject, catalog number, section, title,
> instructor, enrollment, and mode. To detect scheduling conflicts I also need
> the meeting pattern, which isn't in the export:
>
> - Meeting days
> - Start time and end time
> - Building and room
> - Class Number (CRN)
> - Credit hours
> - Component (lecture / lab / recitation), and which sections enroll together
>
> If the report these came from can include those columns, that would cover
> everything I need. If some are easier than others, meeting days and times are
> by far the most important.
>
> Two other questions:
>
> 1. Is there a version of this that refreshes — a scheduled export, a feed, or
>    a system I could query — so the data doesn't go stale mid-registration?
>    A file per semester works, I just want to avoid asking you each time.
> 2. If your office isn't the right one for this, could you point me to who is?
>
> Happy to explain more about the project or show you what I've built.
>
> Thank you,
> Neil Gupta
> [TAMS, expected graduation] · [email]

### Notes on the draft

- It leads with thanks and a concrete ask, not a pitch.
- "Everyone still registers in myUNT" heads off the main worry — that a student
  tool is trying to bypass or replace registration.
- Question 1 is the one that matters long-term. A one-off file means doing this
  again every semester, by hand, forever.
- Question 2 costs nothing and often produces the actual answer.
- Don't attach anything. If they want to see it, they'll ask.

## About querying a server directly

Checked, and worth knowing before you ask:

- There is **no public API**. PeopleSoft guest nodes (`ps_pub`, `ps_gst`) return
  "Site name is not valid" — UNT doesn't run them.
- `catalog.unt.edu` is public but carries course *descriptions* only, no sections.
- `vsb.unt.edu` (Visual Schedule Builder) is public and needs no login, but only
  has Fall 2025 and Spring 2026 loaded. If UNT still maintains VSB, **asking them
  to load Fall 2026 into it may be the single easiest win** — it's an existing
  public system that already publishes exactly this data.
- Everything else requires a logged-in session, which is fine for one person
  refreshing the data but is not something to ask students to do.

That last point is worth raising in the email as an alternative: you're not
asking them to build anything new, just to keep a system they already run
current.
