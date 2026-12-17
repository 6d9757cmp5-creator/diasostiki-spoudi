import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { seedNotifyState, validNotifyState } from './notify.mjs';

const path = new URL('./notify-state.json', import.meta.url);
const shaPath = new URL('./notify-state.sha', import.meta.url);
const legacyPath = new URL('./enimerosi-state.json', import.meta.url);
const basename = 'site/tools/telegram/notify-state.json';

export function remoteNotifyStore({ fetcher = fetch, token = process.env.GH_TOKEN, repo = process.env.GITHUB_REPOSITORY, root = process.env.GITHUB_API_URL || 'https://api.github.com' } = {}) {
  if (!token || !repo) throw new Error('Missing GitHub state access');
  const headers = {authorization: 'Bearer ' + token, accept:'application/vnd.github+json', 'content-type':'application/json'};
  const url = root + '/repos/' + repo + '/contents/';
  return {
    async load() {
      const current = await fetcher(url+basename+'?ref=state',{headers});
      if (current.status === 404) {
        const legacy = await fetcher(url+'site/tools/telegram/enimerosi-state.json?ref=state',{headers});
        if (!legacy.ok) throw new Error('Cannot seed without verified Telegram history: HTTP '+legacy.status);
        const history = JSON.parse(Buffer.from((await legacy.json()).content,'base64'));
        if (!history || typeof history.sent !== 'object' || history.sent === null) throw new Error('Invalid prior Telegram history');
        return {state:seedNotifyState(history),sha:''};
      }
      if (!current.ok) throw new Error('Cannot read shared Telegram state: HTTP '+current.status);
      const data = await current.json();
      const state = JSON.parse(Buffer.from(data.content,'base64'));
      if (!data.sha || !validNotifyState(state)) throw new Error('Invalid shared Telegram state');
      return {state,sha:data.sha};
    },
    async save(state,sha) {
      if (!validNotifyState(state)) throw new Error('Refusing to persist invalid Telegram state');
      const body = {branch:'state',message:'Telegram: shared notification state [skip ci]',content:Buffer.from(JSON.stringify(state,null,2)+'\n').toString('base64'),...(sha?{sha}:{})};
      const response = await fetcher(url+basename,{method:'PUT',headers,body:JSON.stringify(body)});
      if (!response.ok) throw new Error('Shared Telegram state was not committed: HTTP '+response.status);
      const newSha = (await response.json()).content?.sha;
      if (!newSha) throw new Error('Shared Telegram commit outcome is unconfirmed');
      return newSha;
    }
  };
}

export async function persistLocalNotify(state, store = remoteNotifyStore()) {
  const sha = readFileSync(shaPath, 'utf8');
  const newSha = await store.save(state,sha);
  writeFileSync(shaPath,newSha);
  writeFileSync(path,JSON.stringify(state,null,2)+'\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const store = remoteNotifyStore();
  if (process.argv[2] === 'load') {
    const {state,sha} = await store.load();
    writeFileSync(path,JSON.stringify(state,null,2)+'\n');
    writeFileSync(shaPath,sha);
  } else if (process.argv[2] === 'save') {
    await persistLocalNotify(JSON.parse(readFileSync(path,'utf8')),store);
  } else throw new Error('Expected load or save');
}

// A send is not idempotent. Never retry transport failures or uncertain replies.
export async function sendTelegramOnce(token, method, body, fetcher = fetch) {
  let response;
  try {
    response = await fetcher('https://api.telegram.org/bot'+token+'/'+method, {
      method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(body),
    });
  } catch { throw new Error('Telegram transport outcome is unknown'); }
  const out = await response.json().catch(()=>null);
  if (response.ok && out?.ok === true && out.result?.message_id) return out.result;
  const error = new Error('Telegram send not confirmed (HTTP '+response.status+')');
  error.definiteRejection = out?.ok === false && Number.isInteger(out.error_code)
    && out.error_code >= 400 && out.error_code < 500 && response.status === out.error_code;
  throw error;
}
