import {SimulationHost} from './simulation-host.mjs';
import {HABITAT_DEPTH} from './colony.mjs';
const host=new SimulationHost({depth:HABITAT_DEPTH,landscape:true});
self.onmessage=({data})=>{
 try{const {result,transfer}=host.command(data);self.postMessage({id:data.id,...result},transfer)}
 catch(error){self.postMessage({id:data.id,error:error.message})}
};
