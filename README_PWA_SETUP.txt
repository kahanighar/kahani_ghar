KAHANI GHAR — FREE ANDROID PWA SETUP

This ZIP contains your existing website files updated to support installation as an Android app:
- index.html
- style.css
- script.js
- manifest.json
- service-worker.js
- icons/icon-192.png and icon-512.png

IMPORTANT:
1. Keep the file names and folder structure exactly as they are.
2. Upload/replace these files in the ROOT of your existing Cloudflare Pages GitHub repository.
3. Do not delete or change your Supabase settings. The existing publishable key and database code are retained.
4. After Cloudflare finishes deploying, open https://kahanighar.pages.dev/ in Chrome on your Tecno Camon 17.
5. Tap Chrome's three-dot menu (⋮), then choose "Install app" or "Add to Home screen".
6. If an install button appears on the website, you can use that too.

NOTES:
- The app uses the same website and Supabase database; no second database is created.
- The service worker caches the basic app shell. Login, story loading, submissions and admin review still require an internet connection.
- This does not publish the app to Google Play Store.
- If you already have files with these exact names in your repository, replace them with the versions in this ZIP.
