export function setupWorkspace(){
 const $=id=>document.getElementById(id),main=document.querySelector('main'),header=main.querySelector('header'),layout=main.querySelector('.layout'),stack=layout.firstElementChild,aside=layout.querySelector('aside'),scene=$('scenePanel'),toolbar=scene.querySelector('.scene-toolbar'),stats=main.querySelector('.metrics');
 const el=(tag,cls)=>Object.assign(document.createElement(tag),{className:cls});
 const drawer=el('aside','workspace-drawer');drawer.id='drawer';drawer.hidden=true;drawer.setAttribute('aria-label','Observation panel');
 const head=el('div','drawer-head'),title=el('strong','');title.id='drawerTitle';const close=el('button','');close.id='closeDrawer';close.textContent='✕';close.setAttribute('aria-label','Close panel');head.append(title,close);const scroll=el('div','drawer-scroll');drawer.append(head,scroll);
 const panels={};const panel=(key,label)=>{const p=el('section','drawer-content');p.dataset.drawer=key;p.hidden=true;panels[key]={node:p,label};scroll.append(p);return p};
 const [intervene,inspect,activity,events]=aside.children;
 const feedback=$('feedback');main.append(feedback);
 const inspectPanel=panel('inspect','Ant observation');inspectPanel.append(inspect);const antControls=el('div','controls');for(const id of ['centerAnt','follow3d'])antControls.append($(id));inspect.insertBefore(antControls,inspect.querySelector('#inspect'));panel('tools','World interventions').append(intervene);
 const view=panel('view','View & playback');view.append(scene.querySelector('.view-controls'),$('watchRate').closest('.controls'),toolbar);
 const statsPane=panel('stats','Colony statistics'),extra=el('div','metrics extra-metrics');for(const id of ['dug','shared'])extra.append($(id).closest('.metric'));statsPane.append($('worldPanel'),extra,activity,events);
 panel('menu','Colony menu').append(header.querySelector('.controls'));
 aside.remove();layout.append(drawer);stack.classList.add('workspace-stack');header.querySelector('.kicker')?.remove();header.append($('bioClock'));scene.querySelector('.panelhead')?.remove();
 const nav=el('div','scene-nav'),quick=el('div','quick-views'),tabs=el('nav','drawer-nav');tabs.setAttribute('aria-label','Observation panels');for(const id of ['colonyView','outsideView','resetCamera','expandScene'])quick.append($(id));
 const buttons={};for(const [key,label,id] of [['inspect','Ants','openInspect'],['tools','World','openTools'],['view','View','openView'],['stats','Stats','openStats'],['menu','Menu','openMenu']]){const button=el('button','');button.id=id;button.textContent=label;button.setAttribute('aria-expanded','false');buttons[key]=button;tabs.append(button)}
 nav.append(quick,tabs);main.insertBefore(nav,feedback);const selectedStrip=el('div','selected-strip');selectedStrip.id='selectedStrip';selectedStrip.hidden=true;const label=el('span','');label.id='selectedSummary';const track=el('button','');track.id='quickFollow';track.textContent='Follow';track.setAttribute('aria-pressed','false');const details=el('button','');details.id='quickDetails';details.textContent='Details';selectedStrip.append(label,track,details);scene.insertBefore(selectedStrip,$('sceneContent'));
 let active=null;
 function open(name){if(document.body.classList.contains('jumping'))return;active=name;drawer.hidden=!name;title.textContent=panels[name]?.label??'Details';for(const [key,p] of Object.entries(panels)){p.node.hidden=key!==name;buttons[key].setAttribute('aria-expanded',String(key===name))}}
 for(const [key,button] of Object.entries(buttons))button.onclick=()=>open(active===key?null:key);
 close.onclick=()=>open(null);details.onclick=()=>open('inspect');track.onclick=()=>{$('follow3d').click();open(null)};
 return {open,get active(){return active}};
}
