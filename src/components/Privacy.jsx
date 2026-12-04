import { useState } from 'react';
import { clearSettings } from '../lib/storage.js';

export default function Privacy({ onCleared }) {
  const [cleared, setCleared] = useState(false);
  return (
    <article className="card prose">
      <h1>Privacy</h1>
      <p><strong>Short version: Homebound doesn't collect anything about you.</strong></p>
      <ul>
        <li>There are no accounts, no analytics and no tracking.</li>
        <li>The phone number and trips you enter are saved only on this phone (in your browser's storage). They are never sent to us.</li>
        <li>If you turn on "pick the trip from the station I'm at", your location is compared with the station list on this phone and never leaves it.</li>
        <li>Your message is sent by your own WhatsApp or text app. Homebound only prepares the text.</li>
        <li>The only thing the app downloads is the public PATH train feed, through our server. We don't store or log those requests ourselves. Our host (Vercel), like any website host, keeps short-lived standard request logs.</li>
        <li>Tracking links contain only the stations and times of that trip, nothing about who sent them.</li>
      </ul>
      <h2>Delete your data</h2>
      <p>This removes your saved number and trips from this phone.</p>
      <button type="button" className="secondary" disabled={cleared}
        onClick={() => { clearSettings(); setCleared(true); onCleared?.(); }}>
        {cleared ? 'Deleted' : 'Delete my data'}
      </button>
      <h2>About the data</h2>
      <p>Homebound is an independent, free project. It is <strong>not affiliated with PATH or the Port Authority of New York and New Jersey</strong>. Live train times come from the Port Authority's public RidePATH feed. When that feed can't be reached, the community-run <a href="https://path.api.andrewl.dev/docs" target="_blank" rel="noopener">PATH API</a> is used instead. Journey times come from PATH's published timetable (GTFS). Times are estimates. Always check station announcements.</p>
    </article>
  );
}
