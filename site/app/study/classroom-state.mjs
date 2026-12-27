// The presenter owns all state. Only projected() output can reach the audience.
export const initial = () => ({mode:'disconnected', choices:false, ms:0, since:0});
export const elapsed = (state, now) => state.ms + (state.mode==='question' ? Math.max(0,now-state.since) : 0);

export function transition(state, action, now) {
  const mode=state.mode;
  if(mode==='ended')return state;
  if(action==='exit')return {...initial(),mode:'ended'};
  if(action==='disconnect')return initial();
  if(action==='ready')return {...initial(),mode:'ready'};
  if(mode==='disconnected')return state;
  if(action==='change')return {...initial(),mode:'ready'};
  if(action==='start' && ['ready','paused','timeout','solution'].includes(mode)){
    return {...state,mode:'question',since:now,choices:false};
  }
  if(action==='choices' && mode==='question')return {...state,choices:!state.choices};
  const stop = next => ({...initial(),mode:next,ms:elapsed(state,now)});
  if(action==='reveal' && mode==='question')return stop('solution');
  if(['question','solution'].includes(mode)){
    if(action==='pause')return stop('paused');
    if(action==='timeout')return stop('timeout');
  }
  return state;
}

export function projected(state,item,now) {
  if(!['question','solution'].includes(state.mode))return {};
  const view={prompt:item.prompt,seconds:Math.floor(elapsed(state,now)/1000)};
  if(state.mode==='solution')return {...view,answer:item.answer,explanation:item.explanation};
  return state.choices ? {...view,choices:item.choices} : view;
}
