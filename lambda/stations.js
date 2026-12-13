// ============================================================
//  YOUR RADIO STATIONS: edit this list.
//  The FIRST station is the one that plays when you say
//  "Alexa, open my radio".
//
//  Rules for the url:
//   - It MUST start with https://  (Alexa refuses plain http)
//   - MP3, AAC, HLS (.m3u8), .m3u and .pls links all work
//   - Tip: find working https links at https://www.radio-browser.info
//   - Optional backup: add  backup: 'https://...'  to a station. If the main
//     link fails, the skill switches to the backup automatically.
//     (For several, use  backups: ['https://...', 'https://...'] )
// ============================================================
module.exports = [
  {
    name: 'Best FM',
    url: 'https://www.bestfmdebrecen.hu/fm95.m3u',
  },
  {
    name: 'Radio Paradise',
    url: 'https://stream.radioparadise.com/mp3-192',
  },
  {
    name: 'Jazz',
    url: 'https://jazz-wr04.ice.infomaniak.ch/jazz-wr04-128.mp3',
  },
  // Add more like this:
  // { name: 'My Station', url: 'https://example.com/stream.mp3' },
  // With a backup link:
  // { name: 'My Station', url: 'https://example.com/stream.mp3', backup: 'https://other.example.com/stream.mp3' },
];
