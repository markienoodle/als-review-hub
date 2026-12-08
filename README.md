# Empowering ALS Review Hub

React + Vite app with a **local-only database** (IndexedDB via Dexie). No server and no network calls.

## Run
```
npm install
npm run dev      # development
npm run build    # production build in dist/
npm test         # unit tests (stats, parsers, essay grading)
```
Use **Chrome or Edge** on a computer if you want automatic saving to a file (see "Saving to a file").

## Accounts
- The **first account created** on a device is the **uploader** (adds modules, sees students' results). There is no teacher role.
- Everyone else signs up from the login page as a **student** (username + password, with consent; parent/guardian consent for under 18).
- Passwords are stored as salted hashes. The uploader can reset a student's password.

## Student journey (per subject: English, Mathematics, Science, Filipino)
1. **Pretest** — must be taken before the subject's lessons and practice unlock (only when a pretest has been published for that subject).
2. **Learn & practice** — built-in lessons plus any practice modules the uploader added.
3. **Posttest** — unlocks after every lesson and practice passage of the subject is finished.

Pretest and posttest scores are saved automatically and feed the **Research** tab (paired t-test, efficiency, per subject or overall).

## Questions: one attempt, answers saved
- Every question can be answered **once**. Reloading or coming back later shows the student's saved answer; it cannot be changed.
- **Practice:** after answering, the app reveals whether it was right, the explanation for the choice the student picked (if wrong), the correct answer, and why it is right.
- **Pretest / posttest:** the correct answer is not shown while testing. Pretest answers are never revealed; posttest answers can be reviewed after finishing.
- Multiple choice is graded instantly. Essay (summary) questions show guidelines first, then are auto-scored (key ideas, length, own words) and the model summary is revealed after submitting.
- Unfinished tests are saved question by question; the student can leave and continue.

## Resources tab (uploader)
Add modules by uploading a Word file in the **Module Format**:

- First line: **Title**, then the **Reading material** (any number of paragraphs).
- One **table per question**: `Question`, `Choice A`–`Choice D`, `Correct answer` (the answer's text), `Correct answer explanation`, `Wrong answer explanation 1–3` (assigned to the wrong choices in order; leave `x` to skip).
- Essay question: a table with `Question` and `Model answer`.
- More questions for the same reading = more tables. Another reading = a new Title + Reading material followed by its tables.

After uploading, check the result, choose the **subject** and **type** (practice / pretest / posttest), and publish. A blank format and a filled sample can be downloaded from the Add a module page (also in `public/` and `sample/`). PDFs laid out like the sample reading test are still accepted as an alternative.

## Saving to a file
Everything is always stored in the browser database. In **Data**, choose "Choose a file to save to" (Chrome/Edge) and the Hub rewrites that `.json` file after every change (accounts, exam progress, scores). Other browsers: use "Download a copy". The same file can be loaded from the login page to restore everything on another device.

## Notes
- Built-in lesson content is a starter set; the uploader's modules are the main way to add content.
- Data lives on one device unless you move the saved file. Back up regularly.
