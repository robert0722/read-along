# Teacher Stephie Reading Studio

[Open the studio](https://read-along-bx3f.onrender.com/) · [Try a six-slide lesson](https://read-along-bx3f.onrender.com/#practice)

Type a sentence, choose **Full screen**, and press **Space**. Move the pointer over a word to outline it. Move away and back to clear the outline. **Classic** keeps the original behavior.

## Prepare a lesson

- Use **Paste list** for one sentence per slide. Paste two spreadsheet columns for sentences and private teaching notes. For stories, select the blank-line option.
- Select **Slide 1 of …** to browse, move, duplicate or delete slides. **Lessons** opens the local library, including folders and JSON import and export.
- **Phonics** groups selected letters into sounds. Select one group, set its color and marks, click **Mark selection**, then repeat and choose **Done**. Ungrouped letters advance individually.
- **Game** adds a missing word, sight word search, sentence choice or comprehension question. **Pictures** places up to four images on a slide and can delay their appearance.
- **Templates** applies a look to every slide. Save your own with an optional logo. **Text** can match letter sizes across the lesson.
- Switch **Classic** to **Read & Recite** to customize the second reading color, five-star countdown and celebration. Each stage waits for the teacher.

## Present and record

Open **Presenter** before starting if you have a second monitor. Move the notes window to that display. The main window shows the reading board alone in presentation mode.

| Key | What happens |
| --- | --- |
| Space | Show or hide |
| → / ← | Next / previous slide |
| ⌘ Command | Park at the left of the next line, wrapping to the first line after the last. Move the mouse to the left margin or the first word to resume hover. |
| ⌥ Option | Hide the pointer and pause hover, or restore both |
| ↑ | Highlight just the next word, wrapping after the last word |
| ↓ or Page Down / Page Up | Step forward in the current mode / previous word |
| Enter | Next Read & Recite stage or next word |
| S | Reveal another sound, then blend |
| A / P | Toggle answer / delayed pictures |
| R / H / B | Reset / highlight all / blank board |
| C | Celebrate |
| 1–8 | Change reading mode during this presentation |
| Esc | Finish and return to the editor |

**Record** captures the board directly at 1920 × 1080. Enable the microphone for narration. Press Esc, review and download the take before closing the tab. Chrome uses MP4 when supported and otherwise WebM. Try a short take first. Long recordings depend on browser memory and available storage. You can also use your preferred screen recorder.

## Local files and privacy

Open `public/index.html` in desktop Chrome for offline use. Fonts and artwork are embedded. Lessons, notes, art and presets save only to this browser and site. Clearing site data removes them. Export important lessons before changing browsers or devices. The exported JSON includes pictures and notes. Recordings are never uploaded by the studio.

## Development

Use Node.js 22 and desktop Chrome. Run `npm ci`, edit `src/`, run `npm run build`, then `npm test`. Commit the generated `public/index.html` with its sources. Render serves only `public/` from `main`. To check a deployment, set `TEST_URL` to the site URL and run the tests again. The tests use an isolated browser profile and simulated microphone.
