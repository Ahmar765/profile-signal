// Runs in the selected Upwork tab. Only follows its rendered Next control.
export function advanceTalentPage() {
  if(location.protocol!=='https:' || location.hostname!=='www.upwork.com' || !/^\/(?:nx\/search\/talent|search\/profiles)(?:\/|$)/.test(location.pathname)) throw new Error('The scan left talent search. Open the results again to continue.');
  const visible=el=>el && el.getClientRects().length && getComputedStyle(el).visibility!=='hidden' && !el.closest('[hidden],[aria-hidden="true"]');
  const selectors=['[data-test="pagination-next"]','[data-test="pagination-next-page"]','.air3-pagination-next-btn','.up-pagination-next','a[rel="next"]','button[aria-label="Next page" i]','a[aria-label="Next page" i]','button[aria-label="Next" i]','a[aria-label="Next" i]'];
  let candidates=[...document.querySelectorAll(selectors.join(','))].filter(visible);
  if(!candidates.length) {
    const roots=document.querySelectorAll('nav[aria-label*="pagination" i],[data-test*="pagination" i],.air3-pagination,.up-pagination,.pagination');
    candidates=[...roots].flatMap(root=>[...root.querySelectorAll('button,a')]).filter(el=>visible(el) && /^next(?:\s+page)?\s*[›»→]?$/i.test((el.innerText||'').trim()));
  }
  candidates=[...new Set(candidates.map(el=>el.matches('button,a')?el:el.querySelector('button,a')||el))];
  if(!candidates.length) return {clicked:false,reason:'No visible Next control found. This may be the last page, or Upwork may have changed its pagination.'};
  const enabled=candidates.filter(el=>!el.disabled && el.getAttribute('aria-disabled')!=='true' && !el.closest('[aria-disabled="true"],.disabled,.is-disabled'));
  if(!enabled.length) return {clicked:false,reason:'Reached the last results page (Next is disabled).'};
  const el=enabled[0];
  if(el.tagName==='A') {
    const next=new URL(el.getAttribute('href')||location.href,location.href);
    if(next.origin!==location.origin || next.pathname.replace(/\/$/,'')!==location.pathname.replace(/\/$/,'')) throw new Error('The Next link points outside this talent search. The scan stopped.');
    const query=u=>u.searchParams.get('q')||u.searchParams.get('query')||'';
    if(query(next)!==query(new URL(location.href))) throw new Error('The Next link changes your search query. The scan stopped.');
  }
  el.click();
  return {clicked:true,reason:'Waiting for the next results page.'};
}
