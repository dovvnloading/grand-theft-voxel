import { activeProtagonist, protagonistSwitchReason } from './protagonists';
import { rareDefinition, RARE_EVENTS } from './rare-events';
import type { GameState } from './core/types';
import './rare-events.css';
import { sign } from './ui-art';

export interface RareUICallbacks { switchCharacter():void; leaveActivity():void }
const button=(className:string,text:string)=>{
  const b=document.createElement('button');b.type='button';b.className=className;b.textContent=text;return b;
};
/** Personal discoveries stay with their protagonist; the journal never advertises an unseen checklist. */
export class RareUI {
  private abort=new AbortController();
  private header=button('rare-character-button','');
  private headerName=document.createElement('strong');
  private headerHint=document.createElement('small');
  private controls=document.createElement('section');
  private switchButton=button('rare-switch-button','Switch character');
  private switchLabel=document.createElement('span');
  private leaveButton=button('rare-leave-button','Leave activity');
  private leaveConfirmation=document.createElement('div');
  private leaveWarning=document.createElement('p');
  private confirmLeave=button('rare-leave-button','End this encounter');
  private keepActivity=button('rare-switch-button','Keep playing');
  private leaveRun='';
  private reason=document.createElement('p');
  private activeLabel=document.createElement('p');
  private recordSection=document.createElement('section');
  private recordHeading=document.createElement('h3');
  private recordList=document.createElement('ol');
  private recordKey='';
  constructor(root:HTMLElement,callbacks:RareUICallbacks){
    this.header.insertAdjacentHTML('afterbegin',sign('companion'));
    this.switchButton.innerHTML=sign('companion');this.switchButton.append(this.switchLabel);
    this.header.append(this.headerName,this.headerHint);this.header.id='rare-character-switch';this.header.hidden=true;
    root.querySelector('.header-right')?.prepend(this.header);
    this.controls.className='rare-pause-controls';this.controls.setAttribute('aria-label','Characters and current activity');
    this.reason.className='rare-switch-reason';this.reason.id='rare-switch-reason';
    this.activeLabel.className='rare-active-label';this.switchButton.setAttribute('aria-describedby',this.reason.id);
    this.leaveButton.id='rare-leave-activity';this.leaveButton.hidden=true;
    this.leaveConfirmation.className='rare-leave-confirmation';this.leaveConfirmation.hidden=true;
    this.leaveConfirmation.setAttribute('role','group');this.leaveConfirmation.setAttribute('aria-label','End this encounter');
    const decisions=document.createElement('div');decisions.append(this.confirmLeave,this.keepActivity);
    this.leaveConfirmation.append(this.leaveWarning,decisions);
    this.controls.append(this.activeLabel,this.switchButton,this.reason,this.leaveButton,this.leaveConfirmation);
    root.querySelector('.shift-links')?.after(this.controls);
    this.recordSection.className='rare-record-section';this.recordSection.hidden=true;
    this.recordHeading.className='modal-eyebrow';this.recordHeading.id='rare-record-heading';
    this.recordList.className='job-record rare-record';this.recordList.tabIndex=0;this.recordList.dataset.scrollPanel='';
    this.recordList.setAttribute('aria-labelledby',this.recordHeading.id);
    this.recordSection.append(this.recordHeading,this.recordList);
    root.querySelector('#night-record-section')?.after(this.recordSection);
    for(const b of [this.header,this.switchButton])b.addEventListener('click',()=>callbacks.switchCharacter(),{signal:this.abort.signal});
    this.leaveButton.addEventListener('click',()=>{
      this.leaveConfirmation.hidden=false;this.leaveButton.hidden=true;this.keepActivity.focus();
    },{signal:this.abort.signal});
    this.confirmLeave.addEventListener('click',()=>{
      this.leaveConfirmation.hidden=true;callbacks.leaveActivity();
    },{signal:this.abort.signal});
    this.keepActivity.addEventListener('click',()=>{
      this.leaveConfirmation.hidden=true;this.leaveButton.hidden=false;this.leaveButton.focus();
    },{signal:this.abort.signal});
  }
  update(state:GameState,screen:string){
    const owner=activeProtagonist(state),name=owner==='mara'?'Mara':'Kian',other=owner==='mara'?'Kian':'Mara';
    const reason=protagonistSwitchReason(state),run=state.rare.active,definition=run&&rareDefinition(run.id);
    this.header.hidden=screen==='title';this.headerName.textContent=name.toUpperCase();
    this.headerHint.textContent=run?'IN ACTIVITY':'T · SWITCH';
    this.headerHint.hidden=!!state.regional?.finale&&!!reason;
    this.header.disabled=this.switchButton.disabled=!!reason;
    this.header.title=reason??'Switch to '+other+' (T)';this.header.setAttribute('aria-label',reason?name+'. '+reason:'Playing as '+name+'. Switch to '+other+' (T)');
    this.switchLabel.textContent='Switch to '+other+' · T';
    this.reason.textContent=reason??'Switch freely between activities. Each character keeps their own encounters.';
    this.activeLabel.hidden=!run;this.activeLabel.textContent=definition?name+' · '+definition.title:'';
    const leaveRun=run?run.id+'/'+run.episode:'';
    if(this.leaveRun!==leaveRun||screen!=='pause')this.leaveConfirmation.hidden=true;
    this.leaveRun=leaveRun;
    this.leaveButton.hidden=!run||!this.leaveConfirmation.hidden;this.leaveButton.textContent=definition?'Leave '+definition.title:'Leave activity';
    const canShelf=run?.id==='M12'&&!run.actors.some(id=>state.peds.some(actor=>actor.id===id&&actor.health<=0));
    this.confirmLeave.textContent=canShelf?'Keep the model for later':'End this encounter';
    this.leaveWarning.textContent=canShelf?'Oren will keep the unfinished model. Mara can return to resume her work.':
      'This encounter will end. Choices, damage and payments already made remain.';
    this.leaveConfirmation.setAttribute('aria-label',canShelf?'Pause the model work':'End this encounter');
    this.leaveButton.title=this.leaveWarning.textContent;
    const key=[owner,state.rare.revision,run?.id,run?.stage,run?.episode,state.rare.offer,screen].join('/');
    if(key===this.recordKey)return;this.recordKey=key;
    const known=RARE_EVENTS.filter(event=>event.owner===owner&&state.rare.records[event.id]?.known);
    this.recordSection.hidden=!known.length;this.recordHeading.textContent=name.toUpperCase()+"’S ENCOUNTERS";
    this.recordList.replaceChildren(...known.map(event=>{
      const record=state.rare.records[event.id]!;
      const li=document.createElement('li'),title=document.createElement('strong'),place=document.createElement('span'),outcome=document.createElement('p'),status=document.createElement('small');
      title.textContent=event.title;place.className='rare-record-place';place.textContent=event.location;
      outcome.textContent=record.outcome||event.cue;
      status.textContent=run?.id===event.id?'IN PROGRESS · VISIT '+(run.episode+1):record.completed?'CLOSED':record.episode>0?'ANOTHER VISIT · '+event.contact:'MET · '+event.contact;
      li.append(title,place,outcome,status);return li;
    }));
  }
  updateHud(refs:Record<string,HTMLElement>,state:GameState){
    const run=state.rare.active;if(!run)return;
    const definition=rareDefinition(run.id);
    if(!definition)return;
    refs['objective-id'].textContent=run.owner.toUpperCase()+' / ENCOUNTER';
    refs['objective-count'].textContent=definition.episodes>1?'VISIT '+(run.episode+1):'IN PROGRESS';
    refs['objective-count'].classList.remove('urgent','stroke-ready');
  }
  dispose(){this.abort.abort();this.header.remove();this.controls.remove();this.recordSection.remove();}
}
