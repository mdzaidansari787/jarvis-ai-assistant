J.A.R.V.I.S. COMPLETE STARTER PACKAGE

Files:
- index.html: frontend structure
- styles.css: premium dark/gold responsive design
- app.js: chat, local history, voice, file text attachment, tasks, memory, settings, browser reminders
- worker.js: Cloudflare Worker API

CLOUDFLARE SETUP
1. Create/use a Workers AI binding named AI.
2. Create/use a D1 database and bind it as DB.
3. Add Worker secret SESSION_SECRET (random string at least 32 characters).
4. Add Worker secret TAVILY_API_KEY if you want web search.
5. Deploy worker.js as your Worker entry point.
6. Publish index.html, styles.css and app.js together to your GitHub Pages repository.
7. Ensure GitHub Pages origin is exactly https://mdzaidansari787.github.io .

IMPORTANT LIMITATIONS
- Reminders are stored in this browser only. They alert while the page is open; they are not server-pushed notifications.
- File attachment currently reads text-based files only (.txt, .md, .csv, .json, .html, .css, .js, .py). It does not extract PDF or image content.
- Speech recognition depends on browser support and may require an internet connection.
- The Worker initializes its D1 schema if missing. For a mature deployment, move schema creation into a one-time D1 migration.
- Existing local chats are stored in browser localStorage and are not synced across devices.
