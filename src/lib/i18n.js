// All interface and message text. Components use useLang(); message builders
// use translate() with the language chosen for the person receiving it.
import { createContext, useContext } from 'react';

const en = {
  'nav.label': 'Main',
  'nav.send': 'Send',
  'nav.board': 'Trains',
  'nav.settings': 'Settings',
  'brand.home': 'Homebound home',

  'foot.disclaimer': 'Not affiliated with PATH or the Port Authority. Times are estimates.',
  'foot.privacy': 'Privacy',
  'foot.source': 'Source code',

  'trip.home': 'Going home',
  'trip.work': 'Going to work',
  'trip.label': 'Trip',

  'home.checking': 'Checking live trains…',
  'home.nextTrain': 'Next train',
  'home.now': 'now',
  'home.inMin': 'in {n} min',
  'home.arrive': 'Arrive around',
  'home.change': 'Change at {station}',
  'home.noLive': 'No live train info right now. Your message will use the usual time (about {n} min).',
  'home.noRoute': 'No train goes between these stations.',
  'home.send': 'Send my ETA',
  'home.opening': 'Opening…',
  'home.to': 'to {who} by {channel}',
  'home.them': 'them',
  'home.quick': 'Quick updates',
  'home.tip': 'Tip: add Homebound to your home screen, then long-press its icon for one-tap sending.',
  'home.nextTrains': 'Next trains to {station}',
  'home.noTrains': 'No trains listed right now.',
  'home.approx': 'estimated from an earlier station',

  'home.leaveIn': 'Leave in {n} min',
  'home.leaveNow': 'Leave now',
  'home.leaveLabel': 'Leave in',
  'home.leave': 'Leave',
  'home.atStation': "I'm already at {station}",
  'home.doorHome': 'Home around',
  'home.doorWork': 'At work around',

  'board.title': 'Live trains',
  'board.station': 'Station',
  'board.ToNY': 'To New York',
  'board.ToNJ': 'To New Jersey',
  'board.none': 'No trains listed right now.',
  'board.updated': 'Updated {n} s ago',
  'board.justNow': 'Updated just now',
  'board.updatedMin': 'Updated {n} min ago',
  'board.failed': "Can't reach live train data right now. Trying again…",
  'board.star': 'Save {station} as a favourite',
  'board.unstar': 'Remove {station} from favourites',
  'board.favorites': 'Favourite stations',
  'board.approx': '~ estimated from an earlier station on the route',
  'board.ctaTitle': "Tell someone when you'll arrive",
  'board.ctaText': 'One tap sends your live PATH arrival time by WhatsApp or text. Free, no account.',
  'board.ctaBtn': 'Set up one-tap ETA',

  'channel.whatsapp': 'WhatsApp',
  'channel.sms': 'text message',
  'channel.share': 'any app',
  'home.toShare': 'to {who}, pick the app',
  'home.sendTo': 'Send to',
  'toast.copied': 'Message copied. Paste it in any chat.',
  'toast.failed': "Couldn't share from this browser. Choose WhatsApp or SMS in Settings.",
  'toast.tapToShare': 'Tap Send my ETA to choose the app.',

  'chip.missed': 'Missed it',
  'chip.delayed': 'Train delayed',
  'chip.station': 'At the station',
  'chip.late': '10 min late',
  'chip.arrived': "I've arrived",

  'toast.opening': 'Opening {channel}…',

  'min': '{n} min',
  'due': 'due',

  'setup.title': 'Set up in a minute',
  'setup.private': 'Everything you enter stays on this phone. Nothing is sent to us.',
  'setup.step': 'Step {n} of {total}',
  'setup.who': 'Who gets your updates?',
  'setup.name': 'Their name (optional)',
  'setup.namePh': 'e.g. Alex',
  'setup.phone': 'Their phone number, with country code',
  'setup.sendWith': 'Send with',
  'setup.whatsapp': 'WhatsApp',
  'setup.sms': 'Text message (SMS)',
  'setup.share': 'Any app',
  'setup.shareNote': 'You pick the app each time (iMessage, Telegram, Signal, a group chat…). No number needed.',
  'setup.label': 'Name for this (e.g. Family group)',
  'setup.labelPh': 'e.g. Family group',
  'setup.person': 'Person {n}',
  'setup.add': 'Add someone else',
  'setup.remove': 'Remove',
  'setup.default': 'Use for the big button',
  'setup.trips': 'Your trips',
  'setup.optional': '(optional)',
  'setup.from': 'From',
  'setup.to': 'To',
  'setup.station': 'Station…',
  'setup.reverse': 'Use the reverse for "{label}"',
  'setup.location': "Pick the trip from the station I'm at",
  'setup.locationNote': '(location is checked on this phone only, never sent anywhere)',
  'setup.walk': 'Walking time',
  'setup.walkNote': 'Optional. Add your walk at each end to get a leave-by time and a door-to-door arrival.',
  'setup.walkTo': 'Walk to {station}',
  'setup.walkFrom': 'Walk from {station}',
  'setup.minutes': 'min',
  'setup.next': 'Next',
  'setup.back': 'Back',
  'setup.save': 'Save',
  'setup.later': 'You can change this any time in Settings.',
  'setup.errPhone': 'Enter their phone number with the country code, for example +1 201 555 0123.',
  'setup.errTrip': 'Choose the stations for at least one trip.',
  'setup.errSame': 'A trip needs two different stations.',

  'settings.title': 'Settings',
  'settings.setup': 'One-tap ETA',
  'settings.summary': '{who} by {channel}',
  'settings.default': 'big button',
  'settings.notSet': 'Not set up yet. It takes a minute.',
  'settings.edit': 'Edit who and trips',
  'settings.start': 'Set up one-tap ETA',
  'settings.theme': 'Appearance',
  'settings.auto': 'Auto',
  'settings.autoNote': 'Auto turns dark after sunset in New York, or when your phone is in dark mode.',
  'settings.light': 'Light',
  'settings.dark': 'Dark',
  'settings.about': 'About',

  'track.bad': 'Link not recognised',
  'track.badNote': 'This tracking link looks incomplete. Ask them to send it again.',
  'track.waiting': 'Waiting for the train at {station}',
  'track.riding': 'On the train',
  'track.arriving': 'Arriving around',
  'track.arrivingState': 'Almost there',
  'track.arrived': 'Arrived',
  'track.done': 'Should be at {station} now',
  'track.until': 'until {station}',
  'track.over': 'This trip is over',
  'track.overNote': 'Tracking links only work on the day of the trip.',
  'track.board': 'Trains at {station}',
  'track.stops': 'On the way',
  'track.left': 'Train left {station} at {time}',
  'track.leaves': 'Train leaves {station} at {time}',
  'track.changeAt': 'change at {station}',
  'track.doorHome': 'Home around',
  'track.doorWork': 'At work around',
  'track.live': 'Updated from live PATH data',
  'track.usual': 'Estimated from the usual journey time',
  'track.checked': 'checked {time}',
  'track.estimates': 'Times are estimates.',
  'track.what': 'What is Homebound?',

  'privacy.title': 'Privacy',
  'privacy.short': "Short version: Homebound doesn't collect anything about you.",
  'privacy.l1': 'There are no accounts, no analytics and no tracking.',
  'privacy.l2': 'The phone numbers, trips and preferences you enter are saved only on this phone (in your browser\'s storage). They are never sent to us.',
  'privacy.l3': 'If you turn on "pick the trip from the station I\'m at", your location is compared with the station list on this phone and never leaves it.',
  'privacy.l4': 'Your message is sent by your own WhatsApp or text app. Homebound only prepares the text.',
  'privacy.l5': "The only thing the app downloads is the public PATH train feed, through our server. We don't store or log those requests ourselves. Our host (Vercel), like any website host, keeps short-lived standard request logs.",
  'privacy.l6': 'Tracking links contain only the stations and times of that trip, nothing about who sent them.',
  'privacy.delete': 'Delete your data',
  'privacy.deleteNote': 'This removes your saved numbers, trips and preferences from this phone.',
  'privacy.deleteBtn': 'Delete my data',
  'privacy.deleted': 'Deleted',
  'privacy.about': 'About the data',
  'privacy.aboutText': "Homebound is an independent, free project. It is not affiliated with PATH or the Port Authority of New York and New Jersey. Live train times come from the Port Authority's public RidePATH feed. When that feed can't be reached, the community-run PATH API is used instead. Journey times come from PATH's published timetable (GTFS). Times are estimates. Always check station announcements.",
  'privacy.api': 'Community PATH API',

  // Messages (sent to the other person)
  'msg.lead': 'On my way 🚆',
  'msg.leadMissed': 'Missed that one 😅 Taking the next train.',
  'msg.live': '{lead} My train from {from} leaves {when}. I should reach {to} around {arrive}{change}{door}.',
  'msg.usual': '{lead} Heading from {from} to {to} now{change}. It usually takes about {n} min, so around {arrive}{door}.',
  'msg.doorHome': ' (home around {time})',
  'msg.doorWork': ' (at work around {time})',
  'msg.whenNow': 'now',
  'msg.whenAt': 'at {time} (in {n} min)',
  'msg.whenAround': 'around {time} (in {n} min)',
  'msg.change': ' (changing at {station})',
  'msg.track': 'Track it: {url}',
  'status.missedNone': 'Missed my train 😅 I will send a new time once the next one shows up.',
  'status.delayed': 'My train is delayed 😕 I will send a new time soon.',
  'status.station': 'Reached {from}, getting on the next train.',
  'status.late': 'Running about 10 min late, sorry!',
  'status.arrived': 'Reached {to} 🙌',
};

export const dictionaries = { en };
export const LANGS = Object.keys(dictionaries);
export const LOCALES = { en: 'en-US', es: 'es-US' };

export function translate(lang, key, vars = {}) {
  const s = dictionaries[lang]?.[key] ?? en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}

// The phone's language if we have it, otherwise English.
export function detectLang(preferred = globalThis.navigator?.languages ?? []) {
  for (const l of preferred) {
    const base = String(l).slice(0, 2).toLowerCase();
    if (dictionaries[base]) return base;
  }
  return 'en';
}

export const LangContext = createContext('en');

export function useLang() {
  const lang = useContext(LangContext);
  return { lang, t: (key, vars) => translate(lang, key, vars) };
}
