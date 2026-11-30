// Social immunity remains an individual, local response. Infected ants are not
// automatically cured; nutrition, grooming, contamination and exposure matter.
export function immuneStep(c,a,near,dt){
 const before=a.infection,traits=c.profile.settings;
 const contact=near.reduce((sum,b)=>sum+b.infection*.12,0),environment=c.pathogen[a.p]*(.35+.65*a.contamination);
 const exposure=environment+contact;
 if(exposure>.01&&c.rand()<dt*exposure*.52){a.infection=c.clamp(a.infection+.10);c.stats.infectiousContacts++;if(before<=.1&&a.infection>.1)c.observeInteraction?.('infection',a)}
 const nutrition=Math.min(1,a.energy*.75+a.crop*.30),stress=Math.max(0,.4-nutrition)+Math.max(0,c.moisture[a.p]-.83)*.8;
 const immunity=(traits.hygiene?.038:.018)*nutrition;
 const growth=a.infection>.1?.030*(1-a.infection)+stress*.045:0;
 a.infection=c.clamp(a.infection+dt*(growth-immunity));
 // Contact removes surface contamination; hygienic workers can interrupt
 // environmental shedding, but systemic infection is slower to resolve.
 if(a.task==='clean'||a.task==='rest'||a.queen&&traits.hygiene){
  a.contamination=c.clamp(a.contamination-dt*(traits.hygiene?.12:.035));
 }
 c.pathogen[a.p]=c.clamp(c.pathogen[a.p]+a.infection*dt*.035*(.3+.7*a.contamination));
 const burden=dt*a.infection*.14;a.energy-=burden;c.stats.infectionEnergyLoss+=burden;
 if(before>.1&&a.infection<=.1){c.stats.immuneRecoveries++;c.observeInteraction?.('recovery',a)}
}
export function localSanitation(c,a,near){
 if(!c.landscape||!c.profile.settings.hygiene||a.queen||c.isSurface(a.p)||a.cargo||a.material||a.carryingBrood!=null||a.returning)return false;
 const sites=[a.p,...c.neighbors(a.p)].filter(p=>!c.soil[p]&&!c.isSurface(p));
 const dirty=sites.filter(p=>c.waste[p]>.25||c.pathogen[p]>.20).sort((p,q)=>(c.pathogen[q]+c.waste[q]*.1)-(c.pathogen[p]+c.waste[p]*.1))[0];
 const patient=near.filter(b=>b.infection>.1||b.contamination>.25).sort((b,d)=>(d.infection+d.contamination)-(b.infection+b.contamination))[0];
 if(a.energy<.30||a.crop<.08)return false;
 const response=Math.max(dirty==null?0:c.pathogen[dirty]+Math.min(.5,c.waste[dirty]*.1),patient?patient.infection+patient.contamination*.3:0);
 if(a.task!=='clean'&&!(response>.25&&c.rand()<.06*response))return false;
 if(dirty!=null&&c.rand()<.35){
  a.task='clean';if(c.waste[dirty]>=.25){const q=Math.min(1,c.waste[dirty]);c.waste[dirty]-=q;a.cargo='infectedWaste';a.wasteLoad=q;c.pathogen[dirty]*=.78;c.stats.hygienicWaste++;c.observeInteraction?.('clean',a)}
  else{c.pathogen[dirty]*=.88;a.contamination=c.clamp(a.contamination+.008);c.stats.sanitizedCells++}
  return true
 }
 if(patient&&c.rand()<.4){const was=patient.infection>.1;patient.contamination*=.8;patient.infection*=.93;if(was&&patient.infection<=.1){c.stats.immuneRecoveries++;c.observeInteraction?.('recovery',patient)}c.stats.grooming++;c.observeInteraction?.('groom',a,patient);return true}
 return false;
}
