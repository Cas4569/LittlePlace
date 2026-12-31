# A Little Place for Us ♡

A personal New Year letter website with a pink/rose palette, an envelope-opening letter, your two uploaded photos, a Google Drive video embed, a reply form, and a private archive.

## 1. Run it in VS Code

1. Extract the ZIP.
2. Open the `new-year-letter-site` folder in VS Code.
3. Open **Terminal → New Terminal**.
4. Check that Node.js and npm are installed:

   ```bash
   node -v
   npm -v
   ```

5. Install dependencies and start the local website:

   ```bash
   npm install
   npm run dev
   ```

6. Open the local URL Vite prints, usually `http://localhost:5173`.

## 2. Add your real names and letter

Open `src/content.js`. Change the sample values:

- `recipientName` — her name.
- `senderName` — your name.
- `openingLine` and `openingSubline` — the first-screen greeting.
- `letterParagraphs` — replace every sample paragraph with your actual letter.
- Captions and headings — make them sound like the two of you.

The letter currently contains sample prompts, not a finished personal letter. Replace them before sharing the site.

## 3. Your photos and video

The two uploaded photos are already in:

- `public/images/photo-booth-collage.webp`
- `public/images/metro-mirror.webp`

The Google Drive video is embedded in `src/content.js`. It uses this preview URL:

`https://drive.google.com/file/d/1xWybF1TF3VCd-9yRt-XUmnomP-gaVKYl/preview`

For the video to play, open its sharing settings in Google Drive and set **General access → Anyone with the link → Viewer**. The website's iframe cannot bypass a private Drive file's permissions. If you prefer not to make the Drive file link-accessible, download the video and place it in `public/videos/`, then I can update the website to play the local video instead.

## 4. Local preview versus shared letters

Without Firebase configuration, the page runs in local preview mode. Replies are saved to the browser's local storage on that device only. This is useful for testing, but it does **not** sync to her phone or your phone.
The **Our archive** button opens a full-page archive. Your original letter and each submitted reply appear with a date and short preview; selecting one opens the complete letter.

To sync letters with Firebase without requiring sign-in:

1. Create a project at https://console.firebase.google.com/.
2. Add a Web app and copy its Firebase configuration.
3. Create a **Cloud Firestore** database in Production mode.
4. Open the Firestore **Rules** tab, replace its rules with the contents of `firestore.rules`, and publish them.
5. Copy `.env.example` to `.env.local` and fill in the six Firebase values from the Web app configuration.
6. Stop and restart Vite after adding the environment file (`Ctrl+C`, then `npm run dev`).

No Authentication setup or archive accounts are required. The reply form can create letters, and the archive can read them, but letters cannot be edited or deleted from the website.

**Privacy note:** The main website and archive are readable by anyone who has the deployed URL. Anyone with the URL can also submit a letter. Firestore rules validate the letter fields and size, but do not limit how often someone can submit. Do not put passwords, private account details, or anything you would not want someone with the URL to read into the website.

## 5. Build and deploy

Test the production build locally:

```bash
npm run build
npm run preview
```

When you're ready, deploy the project to Vercel. Add the same six Firebase environment variables in Vercel's project settings. Test the reply form and public archive on the live URL before making the QR code.

## 6. Keeping the letters

Firestore stores submitted letters online. The website intentionally does not expose update/delete controls. Still, no hosting provider can promise literal forever-storage: periodically export or back up the Firestore data. Keep the Firebase project account secure.
