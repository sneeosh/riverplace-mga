# River Place MGA member site

The member site reads versioned content from `content/`. The Board Portal has its own private repository so member-site contributors can work without access to board records.

## Edit in a browser

Open [Pages CMS](https://app.pagescms.org/), follow the invite sent to your board email address, and open this repository on `main`.

- **Home and links** holds the welcome text, Golf Genius link, and website contact.
- **Tournament events** holds one event per entry. Use the season and the order field to place it in the schedule. The 2026 events use increments of 10 so events can easily be inserted.
- **Schedule settings** holds the featured season, notices, Match Play windows, and season notes. Add events for a new season before setting it as featured.
- **RP Cup results** holds one result per year.
- **The LINK issues** holds newsletter articles. Enter the issue date in YYYY-MM-DD format.
- **Media** holds the images that can be inserted into content.

Saving on `main` commits the edit and triggers a new deployment once hosting is connected.

## Contribute through GitHub

Branch from `main`, edit the matching JSON or site code, and open a pull request. Each file in `content/tournaments/`, `content/history/`, and `content/newsletter/` holds one entry. Avoid renaming newsletter files after publication because filenames are their URLs. The PR workflow checks that the site builds. Cloudflare Workers can provide a preview URL if preview builds are enabled.

Use Node.js 22 or later.

```sh
npm ci
npm run build
npm run preview
```

The local preview runs on `http://127.0.0.1:8080`.

## Connect hosting and editor access

1. Push these files to a dedicated GitHub repository on `main`.
2. In [Pages CMS](https://app.pagescms.org/), connect the repository using the GitHub App. Invite browser editors from the repository's Collaborators screen. Invite GitHub contributors separately through GitHub. Scope each app installation to the repositories it needs.
3. In Cloudflare Workers, connect this repository with Workers Builds and set production to `main`. Use `npm run build` as the build command and `npx wrangler deploy` as the deploy command. The repository configuration serves `dist/`. Set `NODE_VERSION` to `24`.
4. Check that a board editor can sign in, save a content edit, and see it deployed. A direct-save workflow requires GitHub rules to allow the Pages CMS App to write to `main`. If every edit needs a review, use a separate CMS branch and have a maintainer merge its changes by PR.
5. Verify the member-site audience and attach the canonical domain once the new site has been reviewed. Keep the Notion page available through cutover so old links can direct members to the replacement.

## Migration notes

- The 2026 schedule, Match Play windows, RP Cup results for 2021–2025, Golf Genius link, and the January 2025 newsletter came from the member-facing Notion page and its child pages.
- The original 6-6-6 row lists “September 12th” and “Saturday, Aug 22, 2026.” The Match Play listing gives September 12 for finals and the windows table gives September 19. The website displays the original values and calls out the discrepancy for the Golf Shop to confirm.
- The January 2025 newsletter is historical. Dues and dates mentioned there reflect the source issue.
