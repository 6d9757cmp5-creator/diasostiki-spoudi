/* Records the narration of ui-tools/anatomy-3d/exploded/index.html with ElevenLabs and stores each
   sentence in site/media/anatomy-voice/, with the start time of every word inside that page. Run it yourself; the key is typed hidden,
   is sent only to api.elevenlabs.io and is never written anywhere.
     node site/tools/anatomy-3d/exploded/narrate.mjs
   Optional: ELEVENLABS_VOICE_ID picks the voice (default: a premade voice). */
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const PAGE = fileURLToPath(new URL('../../../ui-tools/anatomy-3d/exploded/index.html', import.meta.url));
const CLIPS = fileURLToPath(new URL('../../../media/anatomy-voice/', import.meta.url));
const API = 'https://api.elevenlabs.io/v1';

function askHidden(question) {
  return new Promise(resolve => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    let muted = false;
    rl._writeToOutput = text => { if (!muted) process.stdout.write(text); };
    process.stdout.write('\nΚάνε εδώ δεξί κλικ (επικόλληση) και πάτα Enter.\n');
    rl.question(question, answer => { rl.close(); process.stdout.write('\n'); resolve(answer.trim()); });
    muted = true; // the question is already on screen; what is typed stays hidden
  });
}

// the key that `elevenlabs onboard init` leaves in .env at the repository root
const ENV = fileURLToPath(new URL('../../../../.env', import.meta.url));
if (fs.existsSync(ENV)) process.loadEnvFile(ENV);

const html = fs.readFileSync(PAGE, 'utf8');
const block = id => JSON.parse(html.match(new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)</script>`))[1]);
const texts = block('texts'), recorded = block('voice');
// only sentences that are new or changed are recorded again, to spare credits
const sentences = Object.entries(texts).filter(([id, text]) => recorded[id]?.text !== text);
if (!sentences.length) { console.log('Όλες οι προτάσεις είναι ήδη ηχογραφημένες.'); process.exit(0); }

const key = process.env.ELEVENLABS_API_KEY || await askHidden('Κλειδί ElevenLabs (δεν θα φαίνεται): ');
const headers = { 'xi-api-key': key, 'content-type': 'application/json' };
async function call(path, options) {
  const response = await fetch(API + path, { ...options, headers, signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw Error('ElevenLabs ' + response.status + ': ' + (await response.text()).slice(0, 300));
  return response.json();
}

// a premade ElevenLabs voice, so the key only needs the Text to Speech permission
const voice = process.env.ELEVENLABS_VOICE_ID || 'JBFqnCBsd6RMkjVDRZzb';
const out = Object.fromEntries(Object.entries(recorded).filter(([id]) => id in texts));
// whatever was recorded is saved even if a later call fails, so credits are not spent twice
try {
  for (const [id, text] of sentences) {
    const result = await call(`/text-to-speech/${voice}/with-timestamps?output_format=mp3_22050_32`, {
      method: 'POST', body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2' })
    });
    const { characters, character_start_times_seconds: times } = result.alignment;
    const starts = [];
    let inWord = false;
    characters.forEach((c, i) => {
      const space = /\s/.test(c);
      if (!space && !inWord) starts.push(times[i]);
      inWord = !space;
    });
    const data = Buffer.from(result.audio_base64, 'base64');
    fs.mkdirSync(CLIPS, { recursive: true });
    fs.writeFileSync(CLIPS + id + '.mp3', data);
    out[id] = { v: createHash('sha1').update(data).digest('hex').slice(0, 8), starts, text };
    console.log('ηχογραφήθηκε', id);
  }
} finally {
  const json = JSON.stringify(out);
  fs.writeFileSync(PAGE, fs.readFileSync(PAGE, 'utf8').replace(/(<script type="application\/json" id="voice">)[\s\S]*?(<\/script>)/, (m, a, b) => a + json + b));
}
console.log('Έτοιμο:', Object.keys(out).length, 'προτάσεις.');
