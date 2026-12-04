import { useCallback, useEffect, useState } from 'react';
import { loadSettings, saveSettings, clearSettings, isReady } from './lib/storage.js';
import { loadPrefs, savePrefs, clearPrefs, defaultPrefs } from './lib/prefs.js';
import { LangContext, detectLang, dictionaries } from './lib/i18n.js';
import { useTheme } from './lib/theme.js';
import { useFeed } from './lib/useFeed.js';
import { useAlerts } from './lib/useAlerts.js';
import Home from './components/Home.jsx';
import Setup from './components/Setup.jsx';
import Settings from './components/Settings.jsx';
import Board from './components/Board.jsx';
import TrackView from './components/TrackView.jsx';
import Privacy from './components/Privacy.jsx';
import Footer from './components/Footer.jsx';
import TabBar from './components/TabBar.jsx';
import Toast from './components/Toast.jsx';
import SkyBand from './components/SkyBand.jsx';
import '@fontsource-variable/plus-jakarta-sans/wght.css';

// Hash routes: #/ (send, or the board before setup), #/board[/<code>], #/setup, #/settings, #/track?..., #/privacy
function readRoute() {
  const hash = location.hash.replace(/^#/, '') || '/';
  const [path, query = ''] = hash.split('?');
  return { path, query };
}

const isLive = path => path === '/' || path === '/track' || path.startsWith('/board');

export default function App() {
  const [route, setRoute] = useState(readRoute);
  const [settings, setSettings] = useState(loadSettings);
  const [prefs, setPrefs] = useState(loadPrefs);
  const [toast, setToast] = useState(null);
  const ready = isReady(settings);
  const lang = dictionaries[prefs.lang] ? prefs.lang : detectLang();

  useTheme(prefs.theme);
  const feed = useFeed(isLive(route.path));
  const alerts = useAlerts(isLive(route.path));

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => {
    const onHash = () => { setRoute(readRoute()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const notify = useCallback(text => setToast({ text, id: Date.now() }), []);
  const hideToast = useCallback(() => setToast(null), []);
  const updatePrefs = patch => setPrefs(p => { const next = { ...p, ...patch }; savePrefs(next); return next; });
  const updateSettings = next => { saveSettings(next); setSettings(next); };

  let page;
  if (route.path === '/track') page = <TrackView query={route.query} feed={feed} alerts={alerts} />;
  else if (route.path === '/privacy') page = <Privacy onClear={() => { clearSettings(); clearPrefs(); setSettings(null); setPrefs(defaultPrefs()); }} />;
  else if (route.path === '/settings') page = <Settings settings={settings} prefs={prefs} onPrefs={updatePrefs} />;
  else if (route.path.startsWith('/board')) page = <Board code={route.path.split('/')[2]} feed={feed} alerts={alerts} prefs={prefs} onPrefs={updatePrefs} showCta={!ready} />;
  else if (route.path === '/' && !ready) page = <Board feed={feed} alerts={alerts} prefs={prefs} onPrefs={updatePrefs} showCta />;
  else if (route.path === '/setup' || !ready) page = <Setup initial={settings} onSave={next => { updateSettings(next); location.hash = '#/'; }} />;
  else page = <Home settings={settings} onChange={updateSettings} feed={feed} alerts={alerts} notify={notify} />;

  return (
    <LangContext.Provider value={lang}>
      <SkyBand />
      <div className="app">
        <header className="top">
          <a href="#/" className="brand" aria-label="Homebound">
            <img src="/icon.svg" alt="" width="30" height="30" />
            <span>Homebound</span>
          </a>
          <TabBar path={route.path} ready={ready} />
        </header>
        <main key={route.path} className="page-in">{page}</main>
        <Footer />
      </div>
      <Toast toast={toast} onDone={hideToast} />
    </LangContext.Provider>
  );
}
