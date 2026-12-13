# My Radio: a personal Alexa skill for streaming internet radio

Put your own radio stream links in a list, then say:

- **"Alexa, open my radio"**: plays your first station
- **"Alexa, ask my radio to play Jazz"**: plays a station by name
- **"Alexa, next"** / **"Alexa, previous"**: switches station while playing
- **"Alexa, stop"** / **"Alexa, pause"** / **"Alexa, resume"**
- **"Alexa, ask my radio to list stations"**

The skill stays private, in development mode, on your own Amazon account. It does not need a subscription, publishing or certification. It runs on Amazon's free **Alexa-hosted** tier.

---

## Setup (about 15 minutes, done once)

### 1. Create the skill
1. Go to <https://developer.amazon.com/alexa/console/ask> and sign in with the **same Amazon account as your Echo**.
2. Click **Create Skill**.
   - Name: `My Radio`
   - Primary locale: **English (UK)**. It must match your Echo's language.
   - Type: **Other** → **Custom** model
   - Hosting: **Alexa-hosted (Node.js)**, region **EU (Ireland)**
   - Template: **Start from Scratch**
3. Wait about a minute while it builds.

### 2. Paste the voice model
1. Open **Build** → **Interaction Model** → **JSON Editor**.
2. Replace everything there with the contents of [`skill-package/interactionModels/custom/en-GB.json`](skill-package/interactionModels/custom/en-GB.json).
3. Click **Save**, then **Build skill**.

### 3. Turn on audio playback
1. Open **Build** → **Interfaces**.
2. Switch on **Audio Player**.
3. Click **Save**, then **Build skill** again.

### 4. Paste the code
1. Open the **Code** tab.
2. Replace `index.js` with [`lambda/index.js`](lambda/index.js).
3. Replace `package.json` with [`lambda/package.json`](lambda/package.json).
4. Create a new file `lambda/stations.js` from [`lambda/stations.js`](lambda/stations.js) and **put your own stations in it**.
5. Click **Save**, then **Deploy**.

### 5. Enable it on your Echo
1. Open the **Test** tab.
2. Change "Skill testing is enabled in" from *Off* to **Development**.

Your Echo devices on the same account can now use it. Try **"Alexa, open my radio"**.

---

## Adding or changing stations

Edit `lambda/stations.js` on the **Code** tab, then click **Deploy**:

```js
module.exports = [
  { name: 'Best FM',        url: 'https://www.bestfmdebrecen.hu/fm95.m3u' },
  { name: 'Radio Paradise', url: 'https://stream.radioparadise.com/mp3-192' },
  { name: 'Jazz',           url: 'https://jazz-wr04.ice.infomaniak.ch/jazz-wr04-128.mp3' },
  { name: 'My Station',     url: 'https://example.com/stream.mp3' },
];
```

- The **first** station is the default.
- URLs **must be `https://`**. Alexa will not play plain `http://` streams.
- MP3, AAC, HLS (`.m3u8`), `.m3u` and `.pls` streams work.
- You can look up stream URLs at <https://www.radio-browser.info>.
- **Optional:** to make station names easier for Alexa to recognise, add them to the `STATION_NAME` list in the interaction model JSON and click **Build skill**. Names not on that list usually still work.

---

## Making it exactly "Alexa, play my radio"

Alexa sends "play …" phrases to music services first. That means "Alexa, play my radio" can end up on Amazon Music instead of this skill. To fix that, use a **Routine** in the Alexa phone app:

1. **More** → **Routines** → **+**
2. **When this happens** → **Voice** → type `play my radio`
3. **Add action** → **Customised** → type `open my radio`
4. Choose your Echo as the device and **Save**.

"Alexa, play my radio" now starts your stream. You can make more routines the same way. For example, "play jazz" could run `ask my radio to play jazz`.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Alexa says "Playing…" but nothing plays | The stream is probably `http://`, or its HTTPS certificate is invalid. Try another URL. Details appear on the **Code** tab → **CloudWatch Logs** (look for `Playback failed`). |
| "I don't know that" / skill not found | Check that the Test tab is set to **Development**, and that the skill locale matches your Echo's language (Alexa app → Device → Language). |
| Using the ASK CLI instead of the console | This repo uses the standard ASK layout (`skill-package/`, `lambda/`). Copy `en-GB.json` to `en-US.json` if your Echo is set to US English. |
