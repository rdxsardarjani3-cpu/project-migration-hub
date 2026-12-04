<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application architecture

InstallAppButton must invoke the native browser prompt directly on click; use the shared InstallAppDialog only for unavailable/iOS fallback and the home invitation, with platform/prompt logic in src/lib/install.ts, because iOS does not support a programmatic install prompt.

Keep the Novels Forever experience in TanStack file routes and domain modules under `src/lib`; this keeps shareable pages distinct and server-only operations behind explicit boundaries.

Author directory previews reuse the catalog's real novels and shared BookCover, not invented portraits, so collections stay accurate.

Keep owner privileges only in `user_roles` checked by `has_role`, and link migrated accounts through the server-only `legacy_user_imports` table after verified email; client input never grants access.

Keep the bundled `src/data/catalog.json` as the base library and layer owner edits from the `catalog_*` tables over it; the site still works if the backend is unreachable.


Looping animations on the Nadia Nawaz page move only transform/opacity and pause off-screen via `usePlayWhenVisible`; reduced-motion calms them instead of stopping them, because the owner wants them visible on every phone.

Reader accounts use Lovable Cloud email+password only; `createReaderAccount` returns `created` when sign-up signs the reader in and `confirm-email` when the project requires email confirmation, so the UI must handle both whatever the auth setting is: `/login` has separate Sign in (`signInOnly`, never creates accounts) and Sign up (`createReaderAccount`) tabs in `src/lib/login.ts`; allowed email domains live there and are mirrored by the `enforce_signup_email_domain` trigger, so change both together.

Signup sends a validated ISO country into profile metadata and displays only aggregate counts from `get_reader_countries`; the human checkbox is a client-side declaration, not CAPTCHA, so it must never be used as an authorization or bot-protection boundary.

Owner access is one pre-created account holding the admin row in `user_roles`; no trigger grants roles on sign-up (`on_auth_user_created_admin` was dropped), because with email confirmation off an email is not proof of ownership.


Server-side module caches hold plain data only, never pending promises; workerd drops promises settled outside the request that created them.

Episode videos come from YouTube or Google Drive (`gd-<fileId>`, played via Drive's /preview embed) and must play inside the site; legacy `tb-` TeraBox ids are kept only so the owner can replace them, because TeraBox blocks off-site playback.

Novel PDFs are either uploaded files in the private `novel-pdfs` store or Google Drive links saved as `gdrive:<fileId>` in `novel_pdfs.file_path`; Drive books open in `/read/$slug` via the Drive /preview embed so they stay on-site.

The Reels section was removed at the owner's request (no tables exist), so do not bring reels back.

YouTube parts play through `SitePlayer` (YouTube iframe API with controls off, cropped and covered, site-drawn controls) so readers never see YouTube's buttons or links; do not add "Watch on YouTube" links on reader pages.

Library shelves (short / complete / ongoing) come from `shelfOf` in `src/lib/catalog.ts`: the owner's `catalog_novels.shelf` wins, else a "last part" title or the newest part's upload day (`last` in catalog.json) decides.

Reader-facing Long novels uses `matchesShelf` to group complete and ongoing shelves without changing stored owner shelf choices, so length browsing preserves completion status.


Reader payments go through Safepay hosted checkout (`src/lib/safepay.*`); access is granted only server-side by `complete_payment` after a verified return signature or webhook, because the owner rejected manual key approval.

GetPay payment code never uses the service-role client: checkout calls `start_getpay_payment`/`set_getpay_tracker` with the reader's session, and the webhook/return call `server_complete_getpay` with `GETPAY_DB_TOKEN` (hash-checked in `payment_server_keys`), so payments work on Vercel where no master key exists.
The app deploys to both Lovable hosting and Vercel: on Vercel (`VERCEL` set), `vite.config.ts` forces this project's public Lovable Cloud URL/publishable key and `src/server.ts` mirrors them into `process.env`, because leftover Vercel settings from the old site pointed at the previous backend. Server code that must run on Vercel never needs the service-role key (it does not exist there).
Owner-editable site-wide values (e.g. Nadia's photo) live in the single-row `site_settings` table; uploaded photos reuse the `novel-covers` store and `is_registered_cover` allows them, so no new public bucket is needed.

Database schema lives in one consolidated migration (`drizzle/migrations/0000_novels_forever_schema.sql`) applied through Lovable's migration tool; the archive's unused signup-verification and deprecated session functions were dropped to keep triggers on sign-up minimal.

The device claim (`activateReaderSession`) runs once per sign-in (keyed by the token's `session_id`), sends the fresh access token itself and retries before signing out, because SIGNED_IN re-fires on tab refocus and the stored session can lag right after sign-in.

Free member accounts live in `free_members`, added only by the admin-checked `grant_free_access` RPC and honoured by `can_read_novel`; the owner creates the reader's login from the admin portal with a throwaway session-less browser client (`src/lib/free-members.ts`), because no service-role key exists on Vercel and the owner's own session must not be replaced.

Novel view numbers come only from `novel_stats.views` (bumped by `countListen` when a part starts in the site player, read in bulk by `get_all_novel_views` into `CatalogOverrides.siteViews`); YouTube view counts in catalog.json or `catalog_videos` are never shown, because the owner wants listens counted on the site itself.

Reader pages live under `src/routes/_reader/` (signed-out visitors go to `/login`); only `/login`, `/auth`, `/reset-password` and `/api` stay open, because the owner requires an account.

Announcement files use the private `announcements` bucket + signed URLs (workspace blocks public buckets). The `owner_lock` code gates only the `/auth` UI; the account password stays the real boundary.
