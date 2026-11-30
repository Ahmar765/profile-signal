// Self-contained: Chrome serializes this function into the isolated page world.
export function collectVisibleTalent() {
  if(location.protocol!=='https:' || location.hostname!=='www.upwork.com' || !/^\/(?:nx\/search\/talent|search\/profiles)(?:\/|$)/.test(location.pathname)) {
    throw new Error('Open an Upwork talent search results page first.');
  }
  const visible=el=>!!el && !!el.getClientRects().length && getComputedStyle(el).visibility!=='hidden' && getComputedStyle(el).display!=='none' && !el.closest('[aria-hidden="true"],[hidden]');
  const text=el=>visible(el)?(el.innerText||el.textContent||'').replace(/\s+/g,' ').trim():'';
  const canonical=href=>{
    try {const u=new URL(href,location.href);if(u.origin!==location.origin) return '';const m=u.pathname.match(/^\/(?:freelancers\/[^/]+|fl\/[^/]+)/);return m?u.origin+m[0]:'';} catch{return '';}
  };
  const urlsIn=el=>new Set([...el.querySelectorAll('a[href]')].map(a=>canonical(a.href)).filter(Boolean));
  const links=[...document.querySelectorAll('a[href*="/freelancers/"],a[href*="/fl/"]')].filter(visible);
  const groups=new Map();
  for(const link of links) {const url=canonical(link.href);if(!url) continue;if(!groups.has(url)) groups.set(url,[]);groups.get(url).push(link);}
  const skillSelector='[data-test="skill"],[data-test="skill-tag"],[data-test="Skill"],.air3-token,.up-skill-badge,[data-test="skills"] li,[class*="skill-tag" i],[class*="skill-badge" i]';
  const bodySelector='[data-test*="description" i],[data-test*="overview" i],[class*="freelancer-description"],[class*="freelancer-overview"],[id^="air3-line-clamp-"]';
  const collected=new Map();let unrecognized=0;
  for(const [url,profileLinks] of groups) {
    // Card wrappers/test IDs vary across Upwork layouts. Bound the card by the
    // shared profile URL instead of requiring a particular heading or wrapper.
    // Never climb into a container holding a different talent's profile link.
    let card=null,best=null,node=profileLinks[0].parentElement;
    for(let depth=0;node && depth<16;depth++,node=node.parentElement) {
      if(urlsIn(node).size>1) break;
      if(!profileLinks.every(link=>node.contains(link))) continue;
      best=node;
      if(node.querySelector(skillSelector) || [...node.querySelectorAll(bodySelector)].some(el=>!el.closest('a') && text(el).length>=40)) {card=node;break;}
    }
    card=card||best;
    if(!card || !visible(card)) {unrecognized++;continue;}
    const pick=selectors=>{for(const sel of selectors) {for(const el of card.querySelectorAll(sel)) {const value=text(el);if(value) return value;}}return '';};
    // Do not fall back to arbitrary headings: many cards put the talent's name there.
    let title=pick(['[data-test="freelancer-title"]','[data-test="freelancer-tile-title"]','[data-test="FreelancerTileTitle"]','[data-test="talent-title"]','[data-test="title"]','.freelancer-title']);
    if(!title && profileLinks.length>1) {
      // Current search cards link both the name heading and the professional
      // title to the same profile. Exclude identity headings and action links.
      const titles=profileLinks.filter(link=>!link.closest('h1,h2,h3,h4,h5,h6,[role="heading"],[data-test*="name" i],[class*="freelancer-name" i]')).map(text).filter(t=>t && !/^(?:view|see|open)(?:\s+\w+)?\s+profile$|^(?:hire|contact|message)(?:\s|$)/i.test(t));
      title=titles.at(-1)||'';
    }
    let overview=pick(['[data-test="freelancer-description"]','[data-test="freelancer-tile-description"]','[data-test="freelancer-overview"]','[data-test="FreelancerTileDescription"]','[data-test="description"]','[data-test="overview"]','.freelancer-description','.freelancer-overview']);
    if(!overview) {
      const paragraphs=[...card.querySelectorAll(`${bodySelector},p`)].filter(el=>!el.closest('a') && !el.querySelector('a[href*="/freelancers/"],a[href*="/fl/"]')).map(text).filter(t=>t.length>=40 && t.split(/\s+/).length>=8);
      overview=paragraphs.sort((a,b)=>b.length-a.length)[0]||'';
    }
    const skillElements=[...card.querySelectorAll(skillSelector)];
    const skills=[...new Set(skillElements.map(text).filter(t=>t && t.length<=100 && !/^\+?\d+$|^skills(?:\s|$)/i.test(t)))].slice(0,50);
    if(!title && !overview && !skills.length) {unrecognized++;continue;}
    collected.set(url,{url,title:title.slice(0,300),overview:overview.slice(0,12000),skills:skills.map(s=>s.slice(0,100)),source:location.origin+location.pathname+location.search,capturedAt:new Date().toISOString(),kind:'page'});
    if(collected.size>=50) break;
  }
  const params=new URLSearchParams(location.search);
  const blocker=!collected.size && /verif(?:y|ying) you are human|security (?:check|verification)|unusual activity|too many requests|access denied/i.test((document.body?.innerText||'').slice(0,15000)) ? 'Upwork displayed a verification, access, or rate-limit message. The scan stopped. Resolve it yourself before starting again.' : '';
  const profiles=[...collected.values()];
  const diagnostics={profileLinks:links.length,uniqueProfileLinks:groups.size,recognizedProfiles:profiles.length,withTitles:profiles.filter(p=>p.title).length,withOverviews:profiles.filter(p=>p.overview).length,withSkills:profiles.filter(p=>p.skills.length).length,unrecognized};
  return {profiles,unrecognized,blocker,diagnostics,context:{query:params.get('q')||params.get('query')||'',url:location.href,sort:params.get('sort')||'Upwork displayed order',capturedAt:new Date().toISOString()}};
}
