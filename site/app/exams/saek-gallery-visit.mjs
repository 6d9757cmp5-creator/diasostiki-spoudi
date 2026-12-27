import {hubVisit} from '../ui/hub-visit.mjs?v=3';

// Only this history entry may restore a gallery search. A fresh deep link wins.
export function galleryVisit({grid,semester,course,search,batch,updateCourses,filter,more,appendMore}) {
  const values = select => Array.from(select.options, o => o.value);
  const combinations = values(semester).flatMap(term => values(course).map(id => term+'/'+id));
  const visit = hubVisit(combinations,batch);
  const saved = visit.saved;
  let direct = false;
  const controller = new AbortController();
  const cancel = () => controller.abort();
  for (const event of ['pointerdown','touchstart','wheel','keydown']) {
    window.addEventListener(event,cancel,{capture:true,passive:true,signal:controller.signal});
  }
  for (const field of [semester,course,search]) {
    field.addEventListener(field===search?'input':'change',()=>{ direct=false; cancel(); });
  }

  function remember() {
    if (direct) return;
    const cards = Array.from(grid.children);
    const chosen = document.activeElement?.closest('.saek-gallery-card');
    const onScreen = card => {
      const r=card.getBoundingClientRect();
      return r.bottom>72 && r.top<innerHeight-60;
    };
    const anchor = chosen && grid.contains(chosen) && onScreen(chosen) ? chosen : cards.find(onScreen);
    visit.save({
      kind:semester.value+'/'+course.value, query:search.value,
      limit:Math.max(1,Math.ceil(cards.length/batch))*batch,
      y:scrollY, href:anchor?.dataset.mediaId||'', top:anchor?.getBoundingClientRect().top||0,
      focusLink:Boolean(chosen===anchor && document.activeElement?.closest('a'))
    });
  }
  window.addEventListener('pagehide',remember);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)remember();});

  return selected => {
    if (!saved) {
      direct=Boolean(selected);
      filter({selected});
      return;
    }
    const [term,id]=saved.kind.split('/');
    semester.value=term;
    updateCourses();
    course.value=values(course).includes(id)?id:'all';
    search.value=saved.query;
    filter();
    for(let shown=batch;shown<saved.limit&&!more.hidden;shown+=batch) appendMore();
    const card=Array.from(grid.children).find(item=>item.dataset.mediaId===saved.href);
    const row=card?.querySelector(saved.focusLink?'a':'button');
    if(visit.back && !controller.signal.aborted) row?.focus({preventScroll:true});
    function position(){
      if(controller.signal.aborted || !grid.isConnected)return;
      const offset=card?.isConnected ? scrollY+card.getBoundingClientRect().top-saved.top : saved.y;
      scrollTo({top:offset,behavior:'instant'});
    }
    position();
    requestAnimationFrame(position);
    void document.fonts.ready.then(position);
  };
}
