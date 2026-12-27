# Nivora

1. Run schema.sql once in the Supabase SQL Editor.
2. Add your site URL under Authentication > URL Configuration.
3. Upload all files to GitHub and enable Settings > Pages.

Working: auth, profile, text posts, likes, follows, comments, saves, realtime chat.
Pending: friends, communities, notifications, block/report, account delete, Google Drive.

## Stage 6 setup
1. SQL Editor: run stage6.sql.
2. Edge Functions > Deploy new function > name it drive > paste drive-function.ts. Turn off "Verify JWT" (the function checks the user itself).
3. Edge Functions > Secrets: GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.
4. Google Cloud: enable Google Drive API; in your OAuth Web client add the redirect URI https://USERNAME.github.io/REPO/drive.html ; on the consent screen add test users.
