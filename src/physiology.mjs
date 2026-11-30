import {scoutFinish} from './scouting.mjs';
import {recordForageOutcome} from './foraging-navigation.mjs';
import {shelterAt} from './surface-ecology.mjs';
// Normalized water and experience budgets, local feedback only. Coefficients are hypotheses.
const tasks=['forage','nurse','dig','clean','rest'];
export function initPhysiology(a){a.water=.85;a.experience=[0,0,0,0,0];a.returnPulse=-100;a.returnOutcome=0;a.recentPositions=[];a.taskHistory=[];a.stall=0}
export function waterFromFood(c,a,amount,kind){const q=Math.max(0,Math.min(1-a.water,amount));a.water+=q;c.stats[kind==='metabolic'?'waterMetabolic':'waterFood']+=q;return q}
export function waterStep(c,a,temp,dt){
 const surface=c.isSurface(a.p),wet=c.moisture[a.p],arid=c.profile.settings.arid;
 const sheltered=surface&&!(a.climbHeight>0)?shelterAt(c,a.p):0;
 const loss=Math.min(a.water,dt*(1-.4*sheltered)*(surface?.035+Math.max(0,.45-wet)*.20+Math.max(0,temp-24)*.006:.013+Math.max(0,.22-wet)*.05)*(arid?.65:1)*(a.task==='rest'?.65:1));
 a.water-=loss;c.stats.waterLost+=loss;
 // Moisture is an environmental availability field, not a volumetric water model.
 const q=a.climbHeight>0?0:Math.min(1-a.water,dt*Math.max(0,wet-.15)*.32,wet*.02);
 if(q>0){a.water+=q;c.moisture[a.p]=Math.max(0,wet-q*.02);c.stats.waterDrunk+=q}
 if(a.water<.25)a.energy-=dt*(.25-a.water)*.25;
}
export function departureFactor(c,a){const dry=1-c.moisture[a.p];return c.clamp((.3+.7*a.water)*(1-.65*dry)*(1+.18*Math.max(0,a.returnSignal)),.08,1)}
export function observeReturn(c,a){
 // Return pulse occurs only when physically crossing into the nest; empty refuse trips do not recruit.
 if(a.cargo||a.trip===0&&a.trailStrength===0)return;
 a.returnOutcome=a.trailStrength>0?1:-1;a.returnPulse=c.tick;recordForageOutcome(c,a,a.returnOutcome===1);scoutFinish(c,a,a.returnOutcome===1);
 c.stats[a.returnOutcome===1?'successfulReturns':'failedReturns']++;
}
export function recordTask(c,a,previous,dt){
 if(a.task!==previous){c.stats.taskSwitches++;a.taskHistory.push({tick:c.tick,task:a.task});if(a.taskHistory.length>12)a.taskHistory.shift()}
 const chosen=tasks.indexOf(a.task);
 for(let i=0;i<5;i++)a.experience[i]=c.clamp(a.experience[i]+dt*(i===chosen?.20*(1-a.experience[i]):-a.experience[i]*.04));
}
export const taskAffinity=(a,i)=>.8+.65*a.experience[i];
export function broodRisk(c,p){return c.profile.settings.hygiene?c.pathogen[p]*1.2+c.waste[p]*.08:0}
export function localHygiene(c,a,near,broodNear){
 // Clean workers near threatened brood deposit a local excavation cue into lower-risk soil.
 // Ordinary excavation carries every grain away; no automatic chamber creation or wall filling.
 if(!c.profile.settings.hygiene||a.task!=='nurse'&&a.task!=='clean'&&a.task!=='dig'||a.infection>.55||!broodNear.length||a.cargo||a.material||a.carryingBrood!=null)return false;
 const risk=broodNear.reduce((r,b)=>Math.max(r,c.pathogen[b.p]),c.pathogen[a.p]);if(risk<.18)return false;
 const sites=c.neighbors(a.p).filter(p=>!c.isSurface(p)&&c.soil[p]>0&&c.soil[p]<255&&c.pathogen[p]<risk-.08);
 if(!sites.length||c.rand()>=.12)return false;
 sites.sort((p,q)=>broodRisk(c,p)-broodRisk(c,q)||p-q);const p=sites[0];
 c.digScent[p]=Math.min(10,c.digScent[p]+2);c.stats.hygieneExcavations++;
 a.task='dig';a.decision=c.tick+16;
 return false;
}
