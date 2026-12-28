# WormDive website

The site at https://wormdive.github.io/. It is plain HTML, CSS, and JavaScript, so there is nothing to build. GitHub Pages serves the `main` branch.

| File | Contents |
| --- | --- |
| index.html, styles.css, app.js | The first page, with the demo, the pictures, and the download button |
| base.css | Fonts, colors, and the taskbar that every page shares. Red is only used where WormDive acts, and blue only where the person at the PC does |
| docs | The guides. One HTML file for each, and one style sheet and script for all |
| 404.html | Shown for addresses that do not exist |
| assets | The mascot, icons, the share picture, fonts with their licenses, and `shots`, the pictures of the app |

**The download button** follows the newest release of [WormDive/WormDive](https://github.com/WormDive/WormDive). It turns into a download when that release has a .zip or .exe file. The list items in the release notes then replace “Newest in the app”.

**To add a guide**, copy one of the files in `docs`, change its title, description, addresses in the head, and the text in `<article>`, and add a line for it to the list in `<div id="pages">` in every guide and to docs/index.html. Give each `h2` and `h3` an `id`. The script does the rest: the marked page, the headings at the side, the links to the previous and next guide, and the search, which reads the guides themselves.

**Pictures of the app** show the real windows with made-up content. Keep names, accounts, and files of real people out of them.

To see the site on your PC, start any web server in this folder, for example `npx serve`. Most of it also works when you open index.html, but the search does not.
