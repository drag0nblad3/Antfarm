// Conditional mutualism: an aphid patch is both a source of honeydew and
// a potential finite prey population. The worker reacts to its own diet task.
import {foodAccessible} from './surface-ecology.mjs';
export function aphidInteraction(c,a){
 if(!c.landscape||!c.profile.settings.aphids||a.returning||a.cargo||a.material||a.tandemRole||!c.isSurface(a.p))return false;
 const f=c.nearbyFood(a.p,1).find(f=>f.type==='aphids'&&f.aphids>1&&foodAccessible(c,a,f));
 if(!f)return false;
 if(a.foodGoal==='protein'&&a.crop>.45&&a.energy>.6&&a.protein<.6&&c.rand()<.035){
  // Consume a fraction of the normalized aphid population; no new biomass.
  const eaten=Math.min(.8,f.aphids, (1-a.protein)/.12);f.aphids-=eaten;
  f.amount=Math.min(f.amount,f.aphids*1.5);const q=eaten*.12;
  a.protein+=q;a.returning=true;a.trailStrength=.025+.72*q;
  a.memory=[...a.route,a.p];a.memoryFood='protein';
  c.stats.aphidPredation+=eaten;c.stats.harvestProtein+=q;
  c.observeInteraction?.('aphidPredation',a,{p:f.p},q);return true;
 }
 // A full crop or active protein search should not trap a worker in attendance.
 if(a.foodGoal!=='sugar'||a.crop>.70||f.amount>.15||a.energy<.35)return false;
 if(c.rand()<.14){
  c.stats.aphidAttendance++;c.observeInteraction?.('aphidTend',a,{p:f.p});return true;
 }
 return false;
}
