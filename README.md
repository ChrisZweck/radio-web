# Radio (web)

The Radio app as a web app for the iPhone home screen. Plain HTML, CSS and JavaScript, no build step or dependencies.

- `public/`: the page. Stations are in `stations.js`, and each also needs a feed in `api/_feeds.js`. Audio plays straight from the broadcasters.
- `api/`: Vercel functions that fetch "now playing" details, since most broadcasters block browsers from doing it directly.
- `npm run dev`: run locally at http://localhost:3000
  (SomaFM refuses pages on `localhost`, so those stations only play once published)
- `npm test`: check every stream and feed
- Push to `main`: publishes, when this repo is connected to the Vercel project
- `vercel --prod`: publish by hand

To install on the iPhone: open the site in Safari, then Share > Add to Home Screen.
