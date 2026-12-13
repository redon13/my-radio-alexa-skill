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
1. Download [`dist/my-radio-lambda.zip`](dist/my-radio-lambda.zip) from this repo: open it on GitHub, then click the download icon.
2. Go to <https://console.aws.amazon.com/lambda>, using the region your account allows (for example **Europe (Stockholm)** on the AWS Free plan).
3. Click **Create function** → **Author from scratch**.
   - Function name: `my-radio`
   - Runtime: the newest **Node.js** offered
   - Expand **Additional settings** and turn on the **HTTP(S) endpoint / Function URL** with auth type **NONE**. The skill checks Amazon's signature on every request itself, so only Alexa can use it.
   - Click **Create function**.
4. On the **Code** tab, click **Upload from** → **.zip file**, choose `my-radio-lambda.zip` and click **Save**.
5. Copy the **Function URL**. It looks like `https://abc123....lambda-url.eu-north-1.on.aws/`. Opening it in a browser should say *My Radio skill is running.*
6. Go to **Configuration** → **General configuration** → **Edit** and set **Timeout** to `10` seconds (the default 3 s can be too short on the first request). Click **Save**.
7. *(Recommended)* Go to **Configuration** → **Environment variables** and add `SKILL_ID` = your Skill ID. The function then answers only your skill.

### 3. Connect the skill to Lambda (Alexa developer console)
1. Open **Build** → **Endpoint** and choose **HTTPS**.
2. Paste the Function URL into **Default Region**.
3. For the certificate, choose **"My development endpoint is a sub-domain of a domain that has a wildcard certificate from a certificate authority"**.
4. Click **Save**.

<details><summary>Alternative: direct Lambda connection (only in Ireland, N. Virginia, Oregon or Tokyo)</summary>

If your AWS account can use **Europe (Ireland) eu-west-1** (Paid plan with advanced features), you can skip the Function URL. Instead, click **Add trigger** → **Alexa** → **Alexa Skills Kit** with your Skill ID. Then in the Alexa console, choose **Endpoint** → **AWS Lambda ARN** and paste the function's ARN.
</details>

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
- **Backup links (optional):** add `backup: 'https://...'` to a station, for example `{ name: 'Best FM', url: 'https://.../fm95.m3u', backup: 'https://.../other-stream.mp3' },`. If the main link fails, the skill switches to the backup automatically. For several, use `backups: ['https://...', 'https://...']`.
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
| "There was a problem with the requested skill's response" | Check that the endpoint URL is right and that the certificate option is set as in step 3. If you set `SKILL_ID`, check it matches. Rejected calls are logged as `Rejected request` in CloudWatch. |
| "I don't know that" / skill not found | Check that the Test tab is set to **Development**, and that the skill locale matches your Echo's language (Alexa app → Device → Language). |
| Using the ASK CLI instead of the console | This repo uses the standard ASK layout (`skill-package/`, `lambda/`). Copy `en-GB.json` to `en-US.json` if your Echo is set to US English. To rebuild the zip after changing code: `cd lambda && npm ci --omit=dev && zip -r ../dist/my-radio-lambda.zip index.js stations.js package.json node_modules`. |
