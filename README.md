# Regression Receipt

Turn before-and-after test outputs into a reviewable Markdown receipt. Run the **same** check yourself against both versions, then paste the command or steps and the exact outputs from both runs. Fill in the expected output, and the page makes a comparison table, identifies the first differing line and character, and lets you copy or download a Markdown report.

- **Before differs · after matches** means the two pasted outputs compared that way. It does not independently establish that a bug was fixed or that either output came from the claimed version.
- Text comparison is case-sensitive and normalizes CRLF and CR to LF. It does not trim spaces or final newlines. Mark a blank field intentionally empty when an empty output is the expected or observed result.
- The page does not execute commands, access a repository, or make network requests. Notes stay in the current tab until you copy or download them. Remove personal information and secrets before sharing the Markdown.

Open `index.html` from the source folder in a modern browser. **Load example** shows a receipt formatting bug. Clipboard permissions vary in local files; use **Download .md** if blocked.

## بالعربي

شغّل نفس الاختبار قبل الإصلاح وبعده، والصق الناتجين مع الناتج المتوقع. الأداة توضّح أول فرق وتجهّز لك تقرير Markdown للمراجعة في طلب الدمج. الأداة تقارن النصوص اللي تلصقها فقط، ما تشغّل أوامر ولا تثبت من وين جا الناتج. شلّ أي أسرار أو بيانات شخصية قبل مشاركة التقرير.

## Test

Run `npm ci`, then `npm test` with Chrome or Chromium installed. Set `CHROME_BIN` to override `/usr/bin/google-chrome`, `SCREENSHOT_DIR` to capture screenshots, or `RECEIPT_LIVE_URL` to test a deployed copy.

MIT licensed. See [LICENSE](LICENSE).
