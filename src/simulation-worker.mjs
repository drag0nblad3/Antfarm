import {SimulationHost} from './simulation-host.mjs';
const host=new SimulationHost();
self.onmessage=({data})=>{
 try{const {result,transfer}=host.command(data);self.postMessage({id:data.id,...result},transfer)}
 catch(error){self.postMessage({id:data.id,error:error.message})}
};
