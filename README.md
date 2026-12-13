# My Radio: a personal Alexa skill for streaming internet radio

Put your own radio stream links in a list, then say:

- **"Alexa, open my radio"**: plays your first station
- **"Alexa, ask my radio to play Jazz"**: plays a station by name
- **"Alexa, next"** / **"Alexa, previous"**: switches station while playing
- **"Alexa, stop"** / **"Alexa, pause"** / **"Alexa, resume"**
- **"Alexa, ask my radio to list stations"**

The skill stays private, in development mode, on your own Amazon account. It does not need a subscription, publishing or certification.

> **Note:** Amazon stopped allowing new *Alexa-hosted* skills on 8 December 2026. This skill therefore runs in your own **AWS Lambda** function. Lambda's free tier covers far more requests than a home radio will ever make, so it costs nothing.

---

## Setup (about 20 minutes, done once)

You need two accounts:
- the **Alexa developer console**, signed in with the same Amazon account as your Echo
- an **AWS account** for Lambda. Sign up free at <https://aws.amazon.com>. A card is needed at signup, but this skill stays inside the free tier.

### 1. Create the skill (Alexa developer console)
1. Go to <https://developer.amazon.com/alexa/console/ask> and click **Create Skill**.
   - Name: `My Radio`
   - Primary locale: **English (UK)**. It must match your Echo's language.
   - Type: **Other** → **Custom** model
   - Hosting: **Provision your own**
   - Template: **Start from Scratch**
2. Once it's created, copy the **Skill ID**. It starts with `amzn1.ask.skill.` and is shown at **Build** → **Endpoint**, or under **Copy Skill ID** on the skills list.

*(You can reuse an existing skill such as "Online radio" instead. Its voice model and endpoint will be replaced in the steps below.)*

### 2. Create the Lambda function (AWS console)
1. Download [`dist/my-radio-lambda.zip`](dist/my-radio-lambda.zip) from this repo: open it on GitHub, then click **Download raw file**.
2. Go to <https://console.aws.amazon.com/lambda>. **In the top-right corner, set the region to Europe (Ireland) eu-west-1.**
3. Click **Create function** → **Author from scratch**.
   - Function name: `my-radio`
   - Runtime: **Node.js 22.x** or newer
   - Click **Create function**.
4. On the **Code** tab, click **Upload from** → **.zip file**, choose `my-radio-lambda.zip` and click **Save**.
5. Click **Add trigger** → choose **Alexa** → **Alexa Skills Kit**. Keep **Skill ID verification** on and paste your Skill ID. Click **Add**.
6. Copy the **Function ARN** from the top of the page. It looks like `arn:aws:lambda:eu-west-1:123456789012:function:my-radio`.

### 3. Connect the skill to Lambda (Alexa developer console)
1. Open **Build** → **Endpoint**, choose **AWS Lambda ARN**, paste the ARN into **Default Region**, and click **Save**.

### 4. Paste the voice model
1. Open **Build** → **Interaction Model** → **JSON Editor**.
2. Replace everything there with the contents of [`skill-package/interactionModels/custom/en-GB.json`](skill-package/interactionModels/custom/en-GB.json) and click **Save**.

### 5. Turn on audio playback
1. Open **Build** → **Interfaces**, switch on **Audio Player**, and click **Save**.
2. Click **Build skill** and wait for it to finish.

### 6. Enable it on your Echo
1. Open the **Test** tab.
2. Change "Skill testing is enabled in" from *Off* to **Development**.

Your Echo devices on the same account can now use it. Try **"Alexa, open my radio"**. You can also type `open my radio` in the Test tab to check it.

---

## Adding or changing stations

In the AWS Lambda console, open the `my-radio` function → **Code** tab. Click `stations.js` in the file list, edit it, then click **Deploy**:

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
| Alexa says "Playing…" but nothing plays | The stream is probably `http://`, or its HTTPS certificate is invalid. Try another URL. Details appear in the Lambda function → **Monitor** → **View CloudWatch logs** (look for `Playback failed`). |
| "There was a problem with the requested skill's response" | The endpoint ARN or the trigger's Skill ID is wrong, or the Lambda function is in a different region from the ARN. |
| "I don't know that" / skill not found | Check that the Test tab is set to **Development**, and that the skill locale matches your Echo's language (Alexa app → Device → Language). |
| Using the ASK CLI instead of the console | This repo uses the standard ASK layout (`skill-package/`, `lambda/`). Copy `en-GB.json` to `en-US.json` if your Echo is set to US English. To rebuild the zip after changing code: `cd lambda && npm ci --omit=dev && zip -r ../dist/my-radio-lambda.zip index.js stations.js package.json node_modules`. |
