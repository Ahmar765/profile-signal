export const LIMIT = 50;
export const blankState = () => ({version:1, profiles:[], context:null, profile:{niche:'',title:'',overview:'',skills:'',audience:'',proof:''}, excluded:[], draft:null});
const STOP = new Set(`a an and are as at be been being but by can could do does for from get had has have help helping i if in into is it its me more most my of on or our out over s so some t than that the their them then there these they this those through to us use using very was we were what when where which who will with work working would you your years experience experienced expert expertise professional clients client projects project services service freelancer freelance available top rated plus upwork success job earned total hours hourly rate view profile read less show talent verified see hire contact skills portfolio english native fluent looking need needs best also about across including`.split(/\s+/));
const ALIASES = [
  [/\b(?:react\s*\.\s*js|reactjs)\b/gi,'react'], [/\b(?:node\s*\.\s*js|nodejs)\b/gi,'node.js'],
  [/\bnext\s*\.?(?:\s*js)\b/gi,'next.js'], [/\bvue\s*\.?(?:\s*js)\b/gi,'vue'],
  [/\bjava\s*script\b/gi,'javascript'], [/\btype\s*script\b/gi,'typescript'],
  [/\bartificial intelligence\b/gi,'ai'], [/\bsearch engine optimization\b/gi,'seo'],
  [/\buser interface\b/gi,'ui'], [/\buser experience\b/gi,'ux'], [/\bwordpress\s*development\b/gi,'wordpress development']
];
export function normalize(text='') {
  let value = String(text).normalize('NFKC').toLowerCase();
  for (const [re,to] of ALIASES) value = value.replace(re,to);
  return value.replace(/[^\p{L}\p{N}+#.\s]/gu,' ').replace(/\.(?!js\b|net\b)/g,' ').replace(/\s+/g,' ').trim();
}
export function tokens(text) {return normalize(text).split(' ').filter(Boolean);}
export function hasTerm(text,term) {
  const source = ` ${tokens(text).join(' ')} `;
  return source.includes(` ${tokens(term).join(' ')} `);
}
function terms(text) {
  const words=tokens(text), result=new Map();
  for(let i=0;i<words.length;i++) for(let n=1;n<=3 && i+n<=words.length;n++) {
    const parts=words.slice(i,i+n);
    if(parts.some(p=>STOP.has(p) || /^\d/.test(p) || p.length<2 && !['c','r'].includes(p))) continue;
    const term=parts.join(' ');result.set(term,(result.get(term)||0)+1);
  }
  return result;
}
export function canonicalUrl(raw) {
  try {
    const u=new URL(raw);
    if(u.protocol!=='https:' || u.hostname!=='www.upwork.com') return '';
    const match=u.pathname.match(/^\/(?:freelancers\/[^/]+|fl\/[^/]+)/);
    return match ? `https://www.upwork.com${match[0]}` : '';
  } catch {return '';}
}
export function cleanProfile(raw) {
  if(!raw || typeof raw!=='object') throw new Error('Each profile must be an object.');
  const url=canonicalUrl(raw.url);
  if(!url) throw new Error('Each record needs a valid https://www.upwork.com/freelancers/… or /fl/… URL.');
  const title=typeof raw.title==='string' ? raw.title.trim().slice(0,300) : '';
  const overview=typeof raw.overview==='string' ? raw.overview.trim().slice(0,12000) : '';
  const skills=Array.isArray(raw.skills) ? [...new Set(raw.skills.filter(s=>typeof s==='string').map(s=>s.trim().slice(0,100)).filter(Boolean))].slice(0,50) : [];
  if(!title && !overview && !skills.length) throw new Error('A record needs a title, overview, or skill tags.');
  return {url,title,overview,skills,source:typeof raw.source==='string' ? raw.source.slice(0,300) : '',capturedAt:typeof raw.capturedAt==='string' ? raw.capturedAt.slice(0,40) : new Date().toISOString(),kind:raw.kind==='demo'?'demo':raw.kind==='import'?'import':'page'};
}
export function mergeProfiles(existing,incoming) {
  const byUrl=new Map(existing.map(p=>[p.url,p]));let added=0,updated=0,skipped=0;
  for(const value of incoming) {
    const p=cleanProfile(value), old=byUrl.get(p.url);
    if(old) {
      const merged={...old,title:p.title||old.title,overview:p.overview.length>old.overview.length?p.overview:old.overview,skills:[...new Set([...old.skills,...p.skills])].slice(0,50)};
      if(JSON.stringify(merged)!==JSON.stringify(old)) {byUrl.set(p.url,merged);updated++;}
    } else if(byUrl.size<LIMIT) {byUrl.set(p.url,p);added++;} else skipped++;
  }
  return {profiles:[...byUrl.values()],added,updated,skipped};
}
export function analyze(profiles,own={},excluded=[]) {
  const ignored=new Set(excluded.map(normalize)), map=new Map();
  profiles.forEach((p,index)=>{
    const fields={title:terms(p.title),overview:terms(p.overview),skills:new Map()};
    p.skills.forEach(s=>{for(const [t,c] of terms(s)) fields.skills.set(t,(fields.skills.get(t)||0)+c);});
    const seen=new Set();
    for(const field of ['title','overview','skills']) for(const [term,count] of fields[field]) {
      if(ignored.has(term)) continue;
      if(!map.has(term)) map.set(term,{term,profiles:0,title:0,overview:0,skills:0,mentions:0,evidence:[]});
      const row=map.get(term);row[field]++;row.mentions+=count;
      if(!seen.has(term)) {row.profiles++;row.evidence.push(index);seen.add(term);}
    }
  });
  const min=profiles.length>=5?2:1;
  const rows=[...map.values()].filter(r=>r.profiles>=min).map(r=>({...r,share:Math.round(r.profiles/Math.max(1,profiles.length)*100),score:r.profiles*5+r.title*3+r.skills*2, inTitle:hasTerm(own.title||'',r.term),inOverview:hasTerm(own.overview||'',r.term),supported:hasTerm(own.skills||'',r.term)}));
  rows.sort((a,b)=>b.profiles-a.profiles || b.score-a.score || b.term.split(' ').length-a.term.split(' ').length || a.term.localeCompare(b.term));
  const priority=rows.filter(r=>r.supported).slice(0,20), matched=priority.filter(r=>r.inTitle||r.inOverview).length;
  return {rows,total:profiles.length,priority,coverage:priority.length?Math.round(matched/priority.length*100):null};
}
export function parseImport(text) {
  let value;try {value=JSON.parse(text);} catch {throw new Error('Import a valid JSON file.');}
  const rows=Array.isArray(value)?value:value?.profiles;
  if(!Array.isArray(rows) || rows.length>500) throw new Error('Expected a JSON array or an object with profiles (maximum 500 input records).');
  return rows.map(p=>cleanProfile({...p,kind:'import'}));
}
export function csv(rows) {
  const safe=value=>{let s=String(value??'');if(/^[\s]*[=+\-@\t\r]/.test(s)) s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
  return [['Keyword','Profiles','Sample share (%)','In titles','In snippets','In skill tags','Total mentions'],...rows.map(r=>[r.term,r.profiles,r.share,r.title,r.overview,r.skills,r.mentions])].map(row=>row.map(safe).join(',')).join('\r\n');
}
export function localDraft(profile,research) {
  const skills=profile.skills.split(/[,;\n]/).map(s=>s.trim()).filter(Boolean);
  if(!profile.niche.trim() || !skills.length) throw new Error('Enter your niche and your real skills first.');
  const ranked=skills.map((s,i)=>({s,i,score:research.rows.find(r=>r.term===normalize(s))?.score||0})).sort((a,b)=>b.score-a.score||a.i-b.i).map(x=>x.s);
  const fit=parts=>{let title='';for(const part of parts) {const next=title?`${title} | ${part}`:part;if(next.length<=70) title=next;}return title;};
  if(profile.niche.trim().length>70) throw new Error('Keep your niche under 71 characters for the title drafts.');
  const titles=[fit([profile.niche.trim(),...ranked.slice(0,2)]),fit([ranked[0],profile.niche.trim()]),fit([profile.niche.trim(),...ranked.slice(1,3)])].filter((v,i,a)=>v&&a.indexOf(v)===i);
  const overview=[`I provide ${profile.niche.trim()}${profile.audience.trim()?` for ${profile.audience.trim()}`:''}.`,`My skills include ${ranked.slice(0,8).join(', ')}.`,profile.proof.trim(),profile.overview.trim(),`Tell me about your project, what you need delivered, and your timeline so we can discuss the next steps.`].filter(Boolean).join('\n\n');
  return {titles,overview,keywords:research.priority.slice(0,12).map(r=>r.term),notes:['Local starter draft. Review and remove repeated wording before use.','Only add skills and proof that you can support. Keyword frequency does not predict invites or search position.'],engine:'local',createdAt:new Date().toISOString()};
}
