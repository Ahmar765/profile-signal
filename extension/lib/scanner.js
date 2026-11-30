// Bounded, cancellable orchestration; Chrome-specific operations are injected.
export async function runPaginatedScan({readPage,advancePage,commitPage,assertActive,onProgress,isStopped,delay=ms=>new Promise(resolve=>setTimeout(resolve,ms)),now=Date.now,pageLimit=20,pageTimeout=20000,pageDelay=1500,runTimeout=180000}) {
  let pages=0,previous='',lastCount=0;
  const seen=new Set(),deadline=now()+runTimeout;
  const check=async()=>{
    if(isStopped()) throw new Error('Stopped by you. Collected profiles are saved.');
    if(now()>deadline) throw new Error('The three-minute scan limit was reached. Collected profiles are saved; start again to continue.');
    await assertActive();
  };
  const wait=async ms=>{for(let remaining=ms;remaining>0;remaining-=250) {await check();await delay(Math.min(remaining,250));}};
  while(pages<pageLimit) {
    const pageDeadline=now()+pageTimeout;let page,signature;
    while(true) {
      await check();page=await readPage();
      if(page.blocker) throw new Error(page.blocker);
      signature=page.profiles.map(p=>p.url).join('\n');
      if(page.profiles.length && signature!==previous) break;
      if(now()>=pageDeadline) {
        if(!page.profiles.length && page.diagnostics?.uniqueProfileLinks) throw new Error(`Found ${page.diagnostics.uniqueProfileLinks} profile links, but their card fields were not recognized. Copy scan details below to diagnose this layout.`);
        throw new Error(previous?'The next page did not load different talent cards in time. Collected profiles are saved.':'No loaded talent cards were found in time. Let the results load, then retry.');
      }
      await wait(500);
    }
    if(seen.has(signature)) throw new Error('Pagination returned to an already collected page. The scan stopped to avoid a loop.');
    seen.add(signature);previous=signature;
    lastCount=await commitPage(page);pages++;
    await onProgress({pages,count:lastCount,message:`Read ${pages} results page${pages===1?'':'s'} · ${lastCount}/50 unique profiles.`});
    if(lastCount>=50) return {status:'complete',pages,count:lastCount,message:'Finished: 50 unique profiles collected.'};
    if(pages>=pageLimit) break;
    await wait(pageDelay);
    await check();
    const next=await advancePage();
    if(!next.clicked) return {status:'complete',pages,count:lastCount,message:`${next.reason} Saved ${lastCount}/50 unique profiles from ${pages} page${pages===1?'':'s'}.`};
  }
  return {status:'stopped',pages,count:lastCount,message:`Stopped at the ${pageLimit}-page safety limit with ${lastCount}/50 profiles. Collected data is saved.`};
}
