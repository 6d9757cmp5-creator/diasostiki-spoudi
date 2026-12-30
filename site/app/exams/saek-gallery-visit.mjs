import {hubVisit} from '../ui/hub-visit.mjs?v=3';

// The same asset can appear in more than one chapter. Use its published
// position in this chapter, independent of filters, paging and visual order.
export function galleryMaterial(placements, course, lesson, asset) {
  const keys = placements?.[course + '-' + String(lesson).padStart(2,'0')];
  const index = Array.isArray(keys) ? keys.indexOf(asset) : -1;
  const point = index >= 0 && index < 10 ? 181 + index : null;
  const review = point ? '?review=material-' + point : '';
  return {point, href:'saek-course-' + course + '.html' + review + '#lesson-' + lesson};
}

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

  // The full-screen viewer can advance well beyond the visible cards.
  let followed;
  function follow(event,card) {
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) followed=card;
  }
  grid.addEventListener('click', event => {
    const link=event.target.closest('.saek-gallery-card-body a');
    if(link)follow(event,link.closest('.saek-gallery-card'));
  });
  grid.addEventListener('saek:caption', e => {
    const link = e.detail.querySelector('a');
    link?.addEventListener('click', event => follow(event,e.target));
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted && followed?.isConnected) {
      const row = followed.querySelector('a');
      row?.focus({preventScroll:true});
      row?.scrollIntoView({block:'nearest',behavior:'instant'});
    }
    followed = null;
  });
  function remember() {
    if (direct) return;
    const cards = Array.from(grid.children);
    const chosen = document.activeElement?.closest('.saek-gallery-card');
    const onScreen = card => {
      const r=card.getBoundingClientRect();
      return r.bottom>72 && r.top<innerHeight-60;
    };
    const viewer = followed && grid.contains(followed) ? followed : null;
    const anchor = viewer || (chosen && grid.contains(chosen) ? chosen : cards.find(onScreen));
    const top = anchor && onScreen(anchor) ? anchor.getBoundingClientRect().top : 96;
    visit.save({
      kind:semester.value+'/'+course.value, query:search.value,
      limit:Math.max(1,Math.ceil(cards.length/batch))*batch,
      y:scrollY, href:anchor?.dataset.mediaId||'', top,
      focusLink:Boolean(viewer || chosen===anchor && document.activeElement?.closest('a'))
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
    function position(){
      if(controller.signal.aborted || !grid.isConnected)return;
      // The shell hides the body briefly during startup. Focus only once the
      // link can receive it and never take it back after a user gesture.
      if(visit.back && document.activeElement===document.body)row?.focus({preventScroll:true});
      const offset=card?.isConnected ? scrollY+card.getBoundingClientRect().top-saved.top : saved.y;
      scrollTo({top:offset,behavior:'instant'});
    }
    position();
    requestAnimationFrame(position);
    void document.fonts.ready.then(position);
    if(visit.back)for(const ms of [120,400,1000,3100])setTimeout(position,ms);
  };
}
