# Interviews and employee records

## Why
Workervet's own HR team interviews candidates who passed, and some are hired. Today the record stops at "Hired". This follows the person on: the interview, the job, a character record at work, promotions, and why anyone was dismissed. Read together, they show whether the test predicts behaviour at work.

## Who
The Workervet team, for every employer. Employers do not sign in. Most candidates are not comfortable with apps, so nothing may depend on a candidate signing in.

## Interviews
- **The invitation** reaches the candidate by email. HR also calls, and may send a WhatsApp message, outside the system. These are ways to invite, never kinds of interview.
- **The interview** is held on a link that the admin adds and the candidate gets by email. It can be added later: the invitation then says that the link will follow, the list says "No link yet", and saving the link emails it. An address can be given in place of a link.
- A candidate with no phone number that can be called is asked for one in the email: sign in and add it, or give it by phone or in a reply. The candidate app asks too. The number sent at sign-up (`phone` on `POST users/candidate`) and in the profile (`PATCH users/candidate/profile`) must reach the `phone` that the admin app reads.
- HR can type in or change the number, on the candidate's record and on an interview that has none. It is sent as `PATCH users/candidates/:id` with `{ phone }`, always whole and with its country code. The server must check it again, save it as the same `phone` that the candidate sees in their profile, show it on their interviews and employee record, and log who changed it (without the number).
- HR writes down what the candidate said: coming, wants another time, not coming, or no answer, with the way they were reached. Each contact is kept. A candidate who does sign in can answer there too.
- Moving an interview sets the answer back to waiting and emails the new time.
- Afterwards: whether they came, notes, a rating for each trait, and a decision (hire, second interview, not taken on, not decided).

## Employees
- Hiring makes an employee record: job, employer, start date, and the test scores as they stood.
- **Ratings:** 1 to 5 on the traits the test measures. Every rating needs an example of what was seen. A trait that was not seen is left out, not scored low.
- **Promotion:** old job, new job, date, reason.
- **Leaving:** resigned, contract ended or dismissed. A dismissal needs a ground, what happened, the date, who decided, and the employee's own account, or a note that they were asked and gave none.

## Rules
- Only an owner can record or read a dismissal. Anyone else sees "Left the job" for every leaver, so the way someone left is not given away. The server must enforce this; hiding it in the page is not enough.
- Reading a dismissal and every change goes in the audit log.
- Nothing is edited or deleted. A correction is added beside the entry, with who and when.
- A person with a record who applies again shows "Has an employment record". Nothing is rejected automatically.
- The AI analysis is never given employment or dismissal records.

## Approaches considered
1. More stages on the application. Small, but a job can outlast an application and has a history of its own.
2. **Chosen:** interviews and employees as records of their own, joined to the candidate.
3. Accounts for each employer. Deferred: it needs separation between employers.

## Requests the server must answer
| Request | Does |
|---|---|
| `GET interviews`, `POST interviews` | list; invite (`message` is the email to send, `send_email` says whether to) |
| `PATCH interviews/:id` | move, add the link, cancel |
| `POST interviews/:id/contacts` | what the candidate said, and how they were reached |
| `POST interviews/:id/outcome` | notes, ratings, decision |
| `GET employees`, `POST employees`, `GET employees/:id` | list (also `?candidate=`), hire, one record |
| `POST employees/:id/reviews`, `/promotions`, `/leaving` | add to the record |
| `GET employees/:id/dismissal` | owner only; logged |
| `POST employees/:id/entries/:entry/corrections` | a correction |
| `GET interviews/mine` | candidate app: a list of their own interviews without notes, ratings, contacts or outcome |
| `POST interviews/:id/reply` | candidate app: `reply` and `note`; add it to `contacts` with the way `app` |
| `auth/admin/whoami` | sends `admin_level`: owner, recruiter or viewer. A viewer reads and changes nothing |

Interviews and hires follow the server's stages (applied, shortlisted, interview, offer, hired, rejected) and its allowed moves:
- `POST interviews` with a job moves that application to `interview`.
- `POST employees` with a job moves that application to `hired`, passing through `offer`, because nobody can be hired from an earlier stage.
- Someone who has not applied is first invited to the job (`POST jobs/:id/invitations`). Their application starts when they accept.

## Dashboard and analytics
- **Needs attention** lists only what someone can act on, and only when there is some: no phone number that can be called, another time wanted, no link yet, an outcome to record, a decision to make, a hire with no employee record, nobody rated in 90 days, a payment waiting.
- **Analytics** counts interviews, hires and leavers from `GET interviews` and `GET employees`, so both must send every record, or these figures come out too low.
- **Test score and work** sets the latest rating of each trait beside the test score for the same trait, for everyone hired, people who left included. It is for all time, and says how few people it rests on until there are 20.
- How people left is shown to owners only. The grounds of dismissals are not charted: reading each one is logged.
- `GET analytics/funnel` should send a stage `Interviewed` before `Hired`. Until it does, the page counts it from the interviews.

## Build steps
1. Rules with tests: phone numbers, links, the message, ratings (`lib/hiring.ts`).
2. Sample server (`lib/mockHiring.ts`) and requests (`hooks/useHiring.ts`).
3. Interviews page, invitation form, record and outcome.
4. Employees page, record, and its forms.
5. Join to Jobs, Talent pool, the candidate record, navigation.
6. Candidate app: the invitation on the dashboard.

## Watch for
- A phone number typed the local way (0803…) or too short: WhatsApp needs the country code, and a bad number must not open a stranger's chat.
- A link pasted without https, or something that is not a web address.
- An interview set in the past, or a second one for someone already invited.
- An interview whose time has passed with nothing recorded.
- Closing a half-written form.
