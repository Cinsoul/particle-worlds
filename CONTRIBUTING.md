# Add an explorer

1. Fork and clone this repository. With Node.js 22+, run `npm run dev`.
2. Open the printed URL. Select **Create a world**, enter a name and bio, choose an outfit and world rules, and optionally add your public social profiles.
3. Save the world, then choose **Profile → Share icon → Prepare to publish**. Pick a unique lowercase ID, such as `quiet-orbit`, and save the JSON to `community/characters/<id>.json`. If you prefer editing by hand, start from [the example](community/examples/first-explorer.json).
4. Run `npm test`, `npm run check` and `npm run dev` again. Your character should appear under **Community**; visit their world and click the little explorer to check the profile.
5. Submit one pull request with one new character file. A maintainer checks the profile and links. The site automatically rebuilds when changes to `community/characters/` reach `main`. Editing a fork alone does not publish anything to Orbfolk.

## What is public

Your submitted file and pull request are public. Share only your own profile links and information you want public. Do not add other people’s personal information, impersonate someone, or include abuse, harassment, or links disguised as another destination. For a private concern, use GitHub’s reporting tools or contact a maintainer privately rather than posting personal details in an issue.

The character file supports only the listed fields and built-in appearance choices: no HTML, JavaScript, remote images, or custom shaders. Reference photos, local drafts, private notes, archived objects, and visitor files are not part of a community submission. Profiles in files do not prove identity. A removed profile may still exist in public Git history or previous copies.

For code changes, explain the visitor-facing effect and how you tested it. Keep the directory workflow local-first and the page usable with a keyboard and on a phone.

### Design or update a world with a planet pack

From **Profile → Preview a planet pack**, open a JSON file, paste JSON or load the starter. The preview checks the same schema as GitHub; nothing is saved or uploaded. See the [DIY example](community/examples/diy-planet.json) for particle colors and motion, avatar options and two building templates. Review the rendered style, avatar and highlighted number placements before you download the reviewed JSON. You can write the file by hand or ask your own AI to update the example, using only its supported fields.

- Use up to eight buildings, one per plot. Plots in JSON are **0–7**; the visible map labels them **1–8**. Use `studio`, `campus`, `gallery`, or `tower`; `natural`, `sand`, `moss`, or `ice`; 1–4 floors; and an integer facing from −2 to 2.
- From your local profile, **Prepare to publish** exports selected building names and layouts. Buildings, bio and social links are opt-in. The JSON never contains original images, archived landmarks, notes, private positions or a whole-world backup.
- A preview is not a submission. When you’re ready, put just the reviewed JSON in `community/characters/<id>.json` in your fork and open a pull request. GitHub PRs and their diffs are public. Automatic publication happens after a maintainer merges and Pages succeeds, not when the file is previewed or when the PR is opened.
- If your published design isn't right, go to **Preview a planet pack → Revise a published planet**, enter its exact ID and load the public copy. Edit locally and preview again. The editor shows the exact existing GitHub file to replace; keep both its filename and `id`. Review your changes against the latest GitHub file, then submit another PR; the same public URL will show the new design after publication. For removal, ask a maintainer or submit a PR removing your own file. Don't edit another person's profile.

### Rename a reviewed world

The display name and the share-link ID are separate. Edit the `world.name` in your existing reviewed character file and submit a PR. Keep the file name and `id` unchanged so existing links still work. For Xindi's featured world, a maintainer edits the display name in [src/founder-world.js](src/founder-world.js); `?world=xindi` does not change.

The editor checks the current public catalog and shows a warning for a duplicate. Private drafts can still be saved, but exported new public submissions and the catalog build reject duplicate display names (case, width, repeated spacing and common invisible formatting differences are ignored). A free name is not reserved until reviewed and published. There is no account, network lookup of private drafts, or authentication step in this static release.

#### Ownership and profiles (planned, not available yet)

When accounts are added, keep a stable account ID, a profile record owned by that account, and stable world/object IDs. Account owners should be able to edit drafts, review what will appear publicly, and explicitly migrate or export their local data. Sign-in details, private photos, and unreviewed milestones are not part of the public profile. Renaming a world must not change its ID or public links. After adding a backend, enforce public name uniqueness in a transaction using the same normalization rather than trusting the browser warning. A cached or local “no match” must never act as a reservation.

### Feature a work inside a building

In your own world, click a building and select **Edit**. Give one project, demo or website a title and an HTTPS link; the description is optional. Save on this device, then choose **Edit → Preview as visitor**. The preview does not share your world.

For a public submission, select the building and separately select **Include work**. Confirm the title, description and link in the public preview. A reviewed building in a planet pack can contain one optional `exhibit` with `title`, `description` and `url`. Optionally add a public GitHub PNG, JPEG, or WebP screenshot as `previewImage` (GitHub file or raw link). Approved cards show the actual interface as an image, not an embedded site. GitHub project cards pull public star counts when opened. A supported YouTube video link shows its thumbnail when there is no custom image; website links without an image stay text-only. Private building stories are never sent in public submissions.

The Arthera Workshop example uses a still from the [Aria Code v0.170.0 repository demo](https://github.com/artheras/aria-code/blob/main/docs/assets/demo-coding.gif).

To pin one landmark on the public profile, select the building in **Prepare to publish**, then choose it under **Pin a landmark**. The optional `world.pinnedPlot` must match a plot in the submitted public buildings. No selection means no pinned card.
