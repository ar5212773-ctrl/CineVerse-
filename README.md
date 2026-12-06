# CineVerse

A real movie-discovery web app built with HTML, CSS, JavaScript and Supabase.

## Current implementation
- Responsive CineVerse landing and authentication interface
- Real Supabase email/password signup and login
- Session restore and sign out
- Server-side owner role assignment for `ar5212773@gmail.com`
- Supabase publishable key only in browser code; no service-role key is exposed

## Supabase project
- Project URL: `https://zlyrvmkhvyhyrkgronlg.supabase.co`
- Owner role is assigned by a database trigger after the owner email signs up.
- If email confirmation is enabled, confirm your email and then sign in again to refresh your role claim.

## Deploy
GitHub Actions deploys the repository root to GitHub Pages on every push to `main`.
In repository Settings → Pages, select **GitHub Actions** as the build and deployment source if it is not already selected.

Expected URL: https://ar5212773-ctrl.github.io/CineVerse-/

## Security
The publishable key is intended for browser use and database access is controlled by Row Level Security. Never add a Supabase secret/service-role key to frontend files.
