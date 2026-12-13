const Alexa = require('ask-sdk-core');
const { verifyAlexaRequest } = require('./verify');
const STATIONS = require('./stations');

// ---------- helpers ----------
const TOKEN_PREFIX = 'station-';

// Token format: "station-<station index>-<link index>" (link 0 = url, 1+ = backups)
function parseToken(token) {
  const [i, u] = String(token || '').replace(TOKEN_PREFIX, '').split('-').map((n) => parseInt(n, 10));
  const index = Number.isInteger(i) && i >= 0 && i < STATIONS.length ? i : 0;
  return { index, link: Number.isInteger(u) && u >= 0 ? u : 0 };
}

function currentIndex(handlerInput) {
  return parseToken(handlerInput.requestEnvelope.context?.AudioPlayer?.token).index;
}

// All stream links of a station: main url first, then backup / backups.
function linksOf(station) {
  return [station.url, station.backup, ...(station.backups || [])].filter(Boolean);
}

function findStation(spoken) {
  if (!spoken) return -1;
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
  const q = norm(spoken);
  let i = STATIONS.findIndex((s) => norm(s.name) === q);
  if (i === -1) i = STATIONS.findIndex((s) => norm(s.name).includes(q) || q.includes(norm(s.name)));
  return i;
}

function play(handlerInput, index, { speak = true, link = 0 } = {}) {
  const station = STATIONS[index];
  const rb = handlerInput.responseBuilder;
  if (speak) rb.speak(`Playing ${station.name}.`);
  return rb
    .addAudioPlayerPlayDirective('REPLACE_ALL', linksOf(station)[link], `${TOKEN_PREFIX}${index}-${link}`, 0, null, {
      title: station.name,
      subtitle: 'My Radio',
    })
    .withShouldEndSession(true)
    .getResponse();
}

function stop(handlerInput) {
  return handlerInput.responseBuilder
    .addAudioPlayerStopDirective()
    .withShouldEndSession(true)
    .getResponse();
}

const is = (handlerInput, type, intent) =>
  Alexa.getRequestType(handlerInput.requestEnvelope) === type &&
  (!intent || Alexa.getIntentName(handlerInput.requestEnvelope) === intent);

// ---------- voice handlers ----------
const LaunchHandler = {
  canHandle: (h) => is(h, 'LaunchRequest'),
  handle: (h) => play(h, 0),
};

const PlayStationHandler = {
  canHandle: (h) => is(h, 'IntentRequest', 'PlayStationIntent'),
  handle(h) {
    const spoken = Alexa.getSlotValue(h.requestEnvelope, 'station');
    if (!spoken) return play(h, 0);
    const i = findStation(spoken);
    if (i === -1) {
      const names = STATIONS.map((s) => s.name).join(', ');
      return h.responseBuilder
        .speak(`Sorry, I don't have ${spoken}. Your stations are: ${names}. Which one?`)
        .reprompt('Which station?')
        .getResponse();
    }
    return play(h, i);
  },
};

const ListStationsHandler = {
  canHandle: (h) => is(h, 'IntentRequest', 'ListStationsIntent'),
  handle: (h) =>
    h.responseBuilder
      .speak(`Your stations are: ${STATIONS.map((s) => s.name).join(', ')}. Which one?`)
      .reprompt('Which station?')
      .getResponse(),
};

const ResumeHandler = {
  canHandle: (h) =>
    is(h, 'IntentRequest', 'AMAZON.ResumeIntent') || is(h, 'PlaybackController.PlayCommandIssued'),
  handle: (h) => play(h, currentIndex(h), { speak: false }),
};

const NextHandler = {
  canHandle: (h) =>
    is(h, 'IntentRequest', 'AMAZON.NextIntent') || is(h, 'PlaybackController.NextCommandIssued'),
  handle: (h) => play(h, (currentIndex(h) + 1) % STATIONS.length, { speak: is(h, 'IntentRequest') }),
};

const PreviousHandler = {
  canHandle: (h) =>
    is(h, 'IntentRequest', 'AMAZON.PreviousIntent') || is(h, 'PlaybackController.PreviousCommandIssued'),
  handle: (h) =>
    play(h, (currentIndex(h) - 1 + STATIONS.length) % STATIONS.length, { speak: is(h, 'IntentRequest') }),
};

const StopHandler = {
  canHandle: (h) =>
    ['AMAZON.StopIntent', 'AMAZON.CancelIntent', 'AMAZON.PauseIntent'].some((n) => is(h, 'IntentRequest', n)) ||
    is(h, 'PlaybackController.PauseCommandIssued'),
  handle: stop,
};

const HelpHandler = {
  canHandle: (h) => is(h, 'IntentRequest', 'AMAZON.HelpIntent'),
  handle: (h) =>
    h.responseBuilder
      .speak('Say "play" and a station name, or say "list stations". Which station?')
      .reprompt('Which station?')
      .getResponse(),
};

const FallbackHandler = {
  canHandle: (h) => is(h, 'IntentRequest', 'AMAZON.FallbackIntent'),
  handle: (h) => play(h, 0),
};

// Built-in audio intents that make no sense for live radio
const UnsupportedAudioIntentHandler = {
  canHandle: (h) =>
    ['AMAZON.LoopOnIntent', 'AMAZON.LoopOffIntent', 'AMAZON.ShuffleOnIntent', 'AMAZON.ShuffleOffIntent',
      'AMAZON.StartOverIntent', 'AMAZON.RepeatIntent'].some((n) => is(h, 'IntentRequest', n)),
  handle: (h) => h.responseBuilder.speak("That isn't supported for live radio.").getResponse(),
};

// ---------- AudioPlayer lifecycle events (must return an empty response) ----------
const AudioPlayerEventHandler = {
  canHandle: (h) => Alexa.getRequestType(h.requestEnvelope).startsWith('AudioPlayer.'),
  handle(h) {
    if (Alexa.getRequestType(h.requestEnvelope) === 'AudioPlayer.PlaybackFailed') {
      const { index, link } = parseToken(h.requestEnvelope.request.token);
      console.log(`Playback failed: ${STATIONS[index].name} link ${link + 1}:`, JSON.stringify(h.requestEnvelope.request.error));
      // Try the station's next backup link, if it has one
      if (link + 1 < linksOf(STATIONS[index]).length) {
        console.log(`Switching ${STATIONS[index].name} to backup link ${link + 2}`);
        return play(h, index, { speak: false, link: link + 1 });
      }
    }
    return h.responseBuilder.getResponse();
  },
};

const SessionEndedHandler = {
  canHandle: (h) => is(h, 'SessionEndedRequest'),
  handle: (h) => h.responseBuilder.getResponse(),
};

const ExceptionEncounteredHandler = {
  canHandle: (h) => is(h, 'System.ExceptionEncountered'),
  handle(h) {
    console.log('System.ExceptionEncountered:', JSON.stringify(h.requestEnvelope.request));
    return h.responseBuilder.getResponse();
  },
};

const ErrorHandler = {
  canHandle: () => true,
  handle(h, error) {
    console.log('Error:', error.stack || error);
    return h.responseBuilder.speak('Sorry, something went wrong with my radio.').getResponse();
  },
};

const builder = Alexa.SkillBuilders.custom()
  .addRequestHandlers(
    LaunchHandler,
    PlayStationHandler,
    ListStationsHandler,
    ResumeHandler,
    NextHandler,
    PreviousHandler,
    StopHandler,
    HelpHandler,
    FallbackHandler,
    UnsupportedAudioIntentHandler,
    AudioPlayerEventHandler,
    SessionEndedHandler,
    ExceptionEncounteredHandler
  )
  .addErrorHandlers(ErrorHandler);

// Optional but recommended: set the Lambda environment variable SKILL_ID to your
// skill's ID (amzn1.ask.skill....) so only your skill is answered.
if (process.env.SKILL_ID) builder.withSkillId(process.env.SKILL_ID);
const skill = builder.create();

// ---------- entry point ----------
// Works two ways:
//  1. Lambda "Function URL" (HTTPS endpoint): used when your AWS account can't use an
//     Alexa-supported region. The request signature is checked so only Amazon can call it.
//  2. Direct "AWS Lambda ARN" endpoint with an Alexa Skills Kit trigger.
exports.handler = async (event, context) => {
  const isHttp = event && event.requestContext && event.requestContext.http;
  if (!isHttp) return skill.invoke(event, context);

  if (event.requestContext.http.method !== 'POST') {
    return { statusCode: 200, headers: { 'Content-Type': 'text/plain' }, body: 'My Radio skill is running.' };
  }

  const body = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : event.body || '';
  try {
    await verifyAlexaRequest(body, event.headers || {});
  } catch (err) {
    console.log('Rejected request:', err.message);
    return { statusCode: 400, body: 'Bad request' };
  }

  const response = await skill.invoke(JSON.parse(body), context);
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json;charset=UTF-8' },
    body: JSON.stringify(response),
  };
};
