# Homebound

One tap tells someone when your PATH train gets you home.

Homebound is a free web app for PATH riders (New Jersey ⇄ Manhattan). Set it up once with who to tell and your usual trips. Then one tap opens WhatsApp or SMS with a message like:

> On my way 🚆 My train from Grove St leaves at 6:19 PM (in 3 min). I should reach 33rd St around 6:43 PM.
> Track it: https://…/#/track?…

The tracking link shows the person waiting a live countdown to your arrival.

## Features

- **One tap:** live next train and arrival time, sent by WhatsApp, SMS or any app through the phone's share sheet (iMessage, Telegram, Signal, group chats).
- **Live departures board:** next trains at any of the 13 stations, both directions, with no setup. Star your favourite stations.
- **Leave-by and door-to-door:** add your walking minutes to get "Leave in 4 min" and "home around 6:51 PM".
- **Several people:** up to five contacts, each with their own app and message language.
- **Delays and service alerts:** trains PATH marks as delayed say so on the board, on the Send screen, in the message and on the tracking link. PATH's official service alerts appear as a banner on the screens they affect; the text is PATH's own.
- **Live tracking link** for the receiver: countdown, progress and the stops on the way. Nothing is stored; the trip is in the link.
- **Quick updates:** missed it, train delayed, at the station, 10 min late, arrived.
- **English and Spanish**, following the phone's language.
- **Day and night themes:** turns dark after sunset in New York or when the phone is in dark mode.
- **Home-screen shortcuts:** install the app, long-press the icon and choose "Going home" to send straight away.
- **Picks your trip automatically** from the station you're at (optional; location is checked on the phone only).
- **Works without live data:** falls back to the usual journey time.
- **Private:** no accounts, no analytics, settings stay on your phone. See the in-app Privacy page.

## How it works

| Part | What |
|---|---|
| Live trains | The Port Authority's public RidePATH feed, relayed by `api/feed.js` (a Vercel function on the same origin, cached 15 s). If that feed refuses (its Cloudflare protection can block cloud servers), the relay falls back to the community [PATH API](https://path.api.andrewl.dev/docs), converted to the same format. The response's `source` field says which one answered. |
| Service alerts | PATH's official alerts (the feed behind panynj.gov/path/en/alerts.html), relayed by `api/alerts.js` (cached 60 s; only the alert time and text are passed on). `src/lib/alerts.js` keeps the ones still in force and works out which lines and stations they concern |
| Journey times | `src/data/network.json`, generated from PATH's published GTFS timetable by `npm run network` |
| Arrival estimate | `src/lib/eta.js`: next train that serves your stop, plus timetable ride time; one change of train is supported |
| Message and links | `src/lib/message.js`, `src/lib/share.js` |
| Board and tracking | `departuresAt()` in `src/lib/eta.js`, `src/lib/progress.js` |
| Text (English, Spanish) | `src/lib/i18n.js`; a test fails if a translation is missing |
| Settings | `src/lib/storage.js` (contacts and trips) and `src/lib/prefs.js` (theme, language, favourite stations), on the device only |

## Develop

```bash
npm install
npm run dev      # http://localhost:5173 (the dev server proxies /api/feed to the live feed)
npm test         # unit tests, including a real feed snapshot
npm run build
npm run network -- [gtfs.zip or URL]   # rebuild journey times from a newer timetable
```

## Deploy

Import the repository on [Vercel](https://vercel.com/new) (framework: Vite). `api/feed.js` is deployed automatically as the feed relay. No environment variables or keys are needed.

## Credits

- Font: [Plus Jakarta Sans](https://github.com/tokotype/PlusJakartaSans) (SIL Open Font License 1.1), bundled through Fontsource and served from this site.

## Disclaimer

Homebound is an independent project and is **not affiliated with PATH or the Port Authority of New York and New Jersey**. Train times are estimates.
