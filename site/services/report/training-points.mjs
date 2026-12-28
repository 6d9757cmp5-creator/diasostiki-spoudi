// Shared by the browser and the report worker. All slots are permanent and
// public. A receipt must fit 18 characters and never contain a learner value.
const locations = new Map();
const slots = new Map();
function add(point) {
  const {id,page,topic,incident,key} = point;
  const slot = [page,topic,incident,key].join('/');
  if (locations.has(id) || slots.has(slot) || id.length > 18) throw Error('Invalid training point ' + id);
  const href = page + '?topic=' + topic + (incident ? '&case=' + incident : '') + '#' + id;
  const entry = Object.freeze({...point,href});
  locations.set(id,entry);
  slots.set(slot,entry);
}

const vital = 'mentor-vitals.html';
const handover = 'mentor-handover.html';
export const trainingLocation = id => locations.get(id);
export const trainingPoints = () => [...locations.keys()];
export const vitalPoint = (topic,key) => slots.get([vital,topic,'',key].join('/'));
export const handoverPoint = (incident,topic,key) => slots.get([handover,topic,incident,key].join('/'));

const questions = {
  bp:['bp-cuff','bp-position'], spo2:['spo2-artefact','spo2-data'],
  temp:['temp-method','temp-unit'], conscious:['avpu-a','avpu-v'],
  trend:['trend-time','trend-artefact'], pulse:['pulse-calc'], resp:['resp-calc']
};
for (const [topic,ids] of Object.entries(questions)) {
  for (const exercise of ids) {
    const quiz = {page:vital,topic,exercise,step:'quiz'};
    add({...quiz,id:'L-'+exercise,key:exercise});
    add({...quiz,id:'L-x-'+exercise,key:'why-'+exercise,explanation:true});
  }
  add({page:vital,topic,id:'L-vt-'+topic,key:'goal',step:'practice'});
}
function task(topic,code,extra = {}) {
  add({page:vital,topic,id:'L-vt-'+code,key:code,step:'practice',exercise:topic,...extra});
}
for (const strip of ['p1','p2','p3','r1','r2','r3']) task(strip[0]==='p'?'pulse':'resp',strip,{strip});
task('bp','cuff');
for (let n=1;n<=6;n++) task('bp','cuff'+n);
for (const [index,observation] of ['alert','voice','pain','unresponsive'].entries()) {
  task('conscious','a'+index,{observation});
  task('conscious','w'+index,{observation,explanation:true});
}
for (const [index,example] of ['stable','artefact','change'].entries()) {
  task('temp','t'+index,{example});
  task('trend','d'+index,{example});
  for (const record of [0,1]) task('spo2','o'+index+record,{example,record});
}

// The case codes and order-item keys do not depend on the order on screen.
const timeline = {
  fall:['0940','0946','1001','1004','1006','1012','1020','1022'],
  breath:['2110','2115','2131','2134','2136','2150','2152']
};
const topics = {capture:'c',dispatch:'d',prealert:'p',structure:'s',record:'r',transfer:'t'};
for (const [incident,times] of Object.entries(timeline)) {
  for (const [topic,code] of Object.entries(topics)) {
    const exercise = incident+'-'+topic;
    const prefix = 'L-h'+incident[0]+code+'-';
    const point = (key,short=key,explanation=false) => add({
      id:key==='title'?'L-'+exercise:prefix+short,
      page:handover,topic,incident,key,exercise,explanation
    });
    point('title');
    point('prompt');
    if (['capture','prealert','structure','record'].includes(topic)) {
      for (const time of times) point('n'+time);
    }
    if (topic==='capture') {
      for (const k of ['onset','call','arrival','age',incident==='fall'?'head':'meds']) point(k);
      point('why','why',true);
    }
    if (topic==='dispatch') {
      for (const key of ['message','send','readback','confirm']) point(key);
      point('hint','hint',true);
    }
    if (topic==='prealert'||topic==='structure') {
      for (let n=1;n<=8;n++) {
        const id=(incident==='fall'?'s':'b')+n;
        point(id);
        if(n>=7)point('why-'+id,'w'+n,true);
      }
      if(topic==='structure')point('model','model',true);
    }
    if (topic==='record') {
      for (const row of [1,2]) for (const field of ['time','hr','rr','bp','spo2','avpu']) point(row+field);
      point('trend');
      point('why','why',true);
    }
    if (topic==='transfer') {
      for (const key of ['identify','structured','questions','documents','acknowledge','question','line1','line2','line3','line4']) point(key);
      point('why','why',true);
    }
  }
}
