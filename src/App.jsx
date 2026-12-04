import { useEffect, useState } from 'react';
import { loadSettings, saveSettings, isReady } from './lib/storage.js';
import Home from './components/Home.jsx';
import Setup from './components/Setup.jsx';
import TrackView from './components/TrackView.jsx';
import Privacy from './components/Privacy.jsx';
import Footer from './components/Footer.jsx';

// Hash routes: #/ (home), #/setup, #/track?..., #/privacy
function readRoute() {
  const hash = location.hash.replace(/^#/, '') || '/';
  const [path, query = ''] = hash.split('?');
  return { path, query };
}

export default function App() {
  const [route, setRoute] = useState(readRoute);
  const [settings, setSettings] = useState(loadSettings);

  useEffect(() => {
    const onHash = () => { setRoute(readRoute()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const save = next => {
    saveSettings(next);
    setSettings(next);
    location.hash = '#/';
  };

  let page;
  if (route.path === '/track') page = <TrackView query={route.query} />;
  else if (route.path === '/privacy') page = <Privacy onCleared={() => setSettings(null)} />;
  else if (route.path === '/setup' || !isReady(settings)) page = <Setup initial={settings} onSave={save} />;
  else page = <Home settings={settings} onChange={next => { saveSettings(next); setSettings(next); }} />;

  return (
    <div className="app">
      <header className="top">
        <a href="#/" className="brand" aria-label="Homebound home">
          <img src="/icon.svg" alt="" width="28" height="28" />
          <span>Homebound</span>
        </a>
        {route.path !== '/track' && isReady(settings) && route.path !== '/setup' && (
          <a href="#/setup" className="top-link">Settings</a>
        )}
      </header>
      <main>{page}</main>
      <Footer />
    </div>
  );
}
