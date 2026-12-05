import { activeProtagonist, protagonistSwitchReason } from './protagonists';
import { rareDefinition, RARE_EVENTS } from './rare-events';
import { isAmbition } from './ambitions';
import { rareAvailable, rareEligible, rareView } from './core/rare-events';
import { ambitionContentNote, ambitionDue } from './core/ambitions';
import type { GameState } from './core/types';
import './rare-events.css';
import { setSign, sign } from './ui-art';
import { encounterSign } from './chapter-sign';

export interface RareUICallbacks {
  switchCharacter():void; leaveActivity():void; pauseActivity():void;
  /** Only consulted on the pause screen while a long chapter runs. */
  activityControls():{pause:string|null;warning:string}|null;
}
const NO_PAUSE='This chapter can pause once everyone is stopped somewhere safe and nobody is chasing you.';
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
  private leaveLabel=document.createElement('span');
  private confirmLabel=document.createElement('span');
  private pauseButton=button('rare-switch-button','Pause this chapter');
  private pauseNote=document.createElement('p');
  private leaveConfirmation=document.createElement('div');
  private leaveWarning=document.createElement('p');
  private confirmLeave=button('rare-leave-button','End this encounter');
  private keepActivity=button('rare-switch-button','Keep playing');
  private leaveRun='';
  private reason=document.createElement('p');
  private activeLabel=document.createElement('p');
  private activeMark=document.createElement('span');
  private activeCopy=document.createElement('span');
  private recordSection=document.createElement('section');
  private recordHeading=document.createElement('h3');
  private recordTitle=document.createElement('span');
  private recordList=document.createElement('ol');
  private ambitionSection=document.createElement('section');
  private ambitionHeading=document.createElement('h3');
  private ambitionTitle=document.createElement('span');
  private ambitionList=document.createElement('ol');
  private recordKey='';
  private recordState?:GameState;
  constructor(root:HTMLElement,private callbacks:RareUICallbacks){
    this.header.insertAdjacentHTML('afterbegin',sign('companion'));
    this.pauseButton.insertAdjacentHTML('afterbegin',sign('pause'));
    this.keepActivity.insertAdjacentHTML('afterbegin',sign('right'));
    this.leaveButton.innerHTML=sign('incident-exit');this.leaveButton.append(this.leaveLabel);
    this.confirmLeave.innerHTML=sign('incident-exit');this.confirmLeave.append(this.confirmLabel);
    this.activeLabel.append(this.activeMark,this.activeCopy);
    this.switchButton.innerHTML=sign('companion');this.switchButton.append(this.switchLabel);
    this.header.append(this.headerName,this.headerHint);this.header.id='rare-character-switch';this.header.hidden=true;
    root.querySelector('.header-right')?.prepend(this.header);
    this.controls.className='rare-pause-controls';this.controls.setAttribute('aria-label','Characters and current activity');
    this.reason.className='rare-switch-reason';this.reason.id='rare-switch-reason';
    this.activeLabel.className='rare-active-label';this.switchButton.setAttribute('aria-describedby',this.reason.id);
    this.leaveButton.id='rare-leave-activity';this.leaveButton.hidden=true;
    this.leaveConfirmation.id='rare-leave-confirmation';this.leaveButton.setAttribute('aria-controls',this.leaveConfirmation.id);
    this.pauseButton.id='rare-pause-activity';this.pauseButton.hidden=true;
    this.pauseNote.className='rare-switch-reason';this.pauseNote.id='rare-pause-note';this.pauseNote.hidden=true;
    this.pauseButton.setAttribute('aria-describedby',this.pauseNote.id);
    this.leaveConfirmation.className='rare-leave-confirmation';this.leaveConfirmation.hidden=true;
    this.leaveConfirmation.setAttribute('role','group');this.leaveConfirmation.setAttribute('aria-label','End this encounter');
    const decisions=document.createElement('div');decisions.append(this.confirmLeave,this.keepActivity);
    this.leaveConfirmation.append(this.leaveWarning,decisions);
    this.controls.append(this.activeLabel,this.switchButton,this.reason,this.pauseButton,this.pauseNote,this.leaveButton,this.leaveConfirmation);
    root.querySelector('.shift-links')?.after(this.controls);
    this.recordSection.className='rare-record-section';this.recordSection.hidden=true;
    this.recordHeading.className='rare-record-heading';this.recordHeading.id='rare-record-heading';
    this.recordHeading.innerHTML=sign('chapter-notebook');this.recordHeading.append(this.recordTitle);
    this.recordSection.setAttribute('aria-labelledby',this.recordHeading.id);
    this.recordList.className='job-record rare-record';this.recordList.tabIndex=0;this.recordList.dataset.scrollPanel='';
    this.recordList.setAttribute('aria-labelledby',this.recordHeading.id);
    this.recordSection.append(this.recordHeading,this.recordList);
    this.ambitionSection.className='rare-record-section';this.ambitionSection.hidden=true;
    this.ambitionHeading.className='rare-record-heading';this.ambitionHeading.id='ambition-record-heading';
    this.ambitionHeading.innerHTML=sign('chapter-notebook');this.ambitionHeading.append(this.ambitionTitle);
    this.ambitionSection.setAttribute('aria-labelledby',this.ambitionHeading.id);
    this.ambitionList.className='job-record rare-record';this.ambitionList.tabIndex=0;this.ambitionList.dataset.scrollPanel='';
    this.ambitionList.setAttribute('aria-labelledby',this.ambitionHeading.id);
    this.ambitionSection.append(this.ambitionHeading,this.ambitionList);
    root.querySelector('#night-record-section')?.after(this.ambitionSection,this.recordSection);
    for(const b of [this.header,this.switchButton])b.addEventListener('click',()=>callbacks.switchCharacter(),{signal:this.abort.signal});
    this.pauseButton.addEventListener('click',()=>callbacks.pauseActivity(),{signal:this.abort.signal});
    this.leaveButton.addEventListener('click',()=>{
      this.leaveConfirmation.hidden=false;this.leaveButton.hidden=true;this.leaveButton.setAttribute('aria-expanded','true');this.keepActivity.focus();
    },{signal:this.abort.signal});
    this.confirmLeave.addEventListener('click',()=>{
      this.leaveConfirmation.hidden=true;callbacks.leaveActivity();
    },{signal:this.abort.signal});
    this.keepActivity.addEventListener('click',()=>{
      this.leaveConfirmation.hidden=true;this.leaveButton.hidden=false;this.leaveButton.setAttribute('aria-expanded','false');this.leaveButton.focus();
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
    this.activeLabel.hidden=!definition;
    if(definition&&run){
      setSign(this.activeMark,encounterSign(run.id));
      const chapter=definition.long?.chapters[run.episode];
      const label=chapter?definition.title+' · '+name+' · Chapter '+(run.episode+1)+'/3 · '+chapter.title:name+' · '+definition.title;
      if(this.activeCopy.textContent!==label)this.activeCopy.textContent=label;
    }
    const leaveRun=run?run.id+'/'+run.episode:'';
    if(this.leaveRun!==leaveRun||screen!=='pause')this.leaveConfirmation.hidden=true;
    this.leaveRun=leaveRun;
    this.leaveButton.hidden=!run||!this.leaveConfirmation.hidden;
    this.leaveButton.setAttribute('aria-expanded',String(!this.leaveConfirmation.hidden));
    const ambition=!!run&&isAmbition(run.id),long=!!definition&&!!definition.long,controls=long&&screen==='pause'?this.callbacks.activityControls():null;
    this.leaveLabel.textContent=ambition?'Leave for now':long?'Leave this situation':definition?'Leave '+definition.title:'Leave activity';
    this.pauseButton.hidden=this.pauseNote.hidden=!long||!run||!this.leaveConfirmation.hidden;
    this.pauseButton.disabled=!controls?.pause;this.pauseNote.textContent=controls?.pause??NO_PAUSE;
    this.pauseButton.title=this.pauseNote.textContent;
    const canShelf=run?.id==='M12'&&!run.actors.some(id=>state.peds.some(actor=>actor.id===id&&actor.health<=0));
    this.confirmLabel.textContent=ambition?'Return later':long?'Leave for good':canShelf?'Keep the model for later':'End this encounter';
    this.leaveWarning.textContent=ambition?'You can pick this up where you left it. Return when you are ready.':long?controls?.warning??'Leaving ends this chapter. What is already settled stays settled.':
      canShelf?'Oren will keep the unfinished model. Mara can return to resume her work.':
      'This encounter will end. Choices, damage and payments already made remain.';
    this.leaveConfirmation.setAttribute('aria-label',ambition?'Leave this ambition for now':long?'Leave this situation':canShelf?'Pause the model work':'End this encounter');
    this.leaveButton.title=this.leaveWarning.textContent;
    const known=RARE_EVENTS.filter(event=>event.owner===owner&&state.rare.records[event.id]?.known);
    const ambitions=known.filter(event=>isAmbition(event.id)),encounters=known.filter(event=>!isAmbition(event.id));
    const available=rareAvailable(state);
    const appointments=ambitions.map(event=>{
      const record=state.rare.records[event.id]!;
      const due=ambitionDue(state,record);
      return {event,record,ready:due&&available&&rareEligible(state,event.id),due};
    });
    const key=[owner,state.rare.revision,run?.id,run?.stage,run?.episode,run?.text.pendingCue,state.rare.offer,screen,
      ...appointments.map(entry=>entry.event.id+':'+entry.ready+':'+entry.due),Math.floor(state.rare.eligibleTime/15)].join('/');
    if(key===this.recordKey&&this.recordState===state)return;this.recordKey=key;this.recordState=state;
    this.ambitionSection.hidden=!ambitions.length;this.ambitionTitle.textContent=name+'’s ambitions';
    this.ambitionList.replaceChildren(...appointments.map(({event,record,ready,due})=>{
      const active=run?.id===event.id,paused=!!record.flags.ambitionPaused,view=rareView(state,event.id),memory=active?run!:record;
      const li=document.createElement('li'),title=document.createElement('strong'),place=document.createElement('span'),outcome=document.createElement('p'),status=document.createElement('small');
      title.textContent=event.title;place.className='rare-record-place';place.textContent=memory.text.where||event.location;
      outcome.textContent=active||paused?view.phase:record.outcome||event.cue;
      status.textContent=active?'IN PROGRESS':record.completed?'REMEMBERED':
        ready?paused?'RETURN WHEN READY':'READY · '+event.contact:due?'RETURN LATER':'CALLBACK PENDING';
      li.className='rare-chapter-entry';li.dataset.state=active?'active':paused?'paused':record.completed?'closed':'known';
      const heading=document.createElement('div');heading.className='rare-chapter-heading';heading.innerHTML=sign('companion');heading.append(title);
      li.append(heading,place,outcome,status);
      const recap=document.createElement('ul');recap.className='rare-record-recap';
      for(const text of [active||paused?record.outcome:'',memory.text.keepsake,active||paused?'':ambitionContentNote(state,event.id)??'']){
        if(!text||text===outcome.textContent)continue;
        const item=document.createElement('li');item.textContent=text;recap.append(item);
      }
      if(recap.childElementCount)li.append(recap);
      return li;
    }));
    this.recordSection.hidden=!encounters.length;this.recordTitle.textContent=name+'’s encounters';
    this.recordSection.classList.toggle('has-chapters',encounters.some(event=>!!event.long));
    this.recordList.replaceChildren(...encounters.map(event=>{
      const record=state.rare.records[event.id]!;
      const li=document.createElement('li'),title=document.createElement('strong'),place=document.createElement('span'),outcome=document.createElement('p'),status=document.createElement('small');
      title.textContent=event.title;place.className='rare-record-place';place.textContent=event.location;
      outcome.textContent=record.outcome||event.cue;
      if(event.long){
        const chapters=event.long.chapters,paused=record.long?.suspended,next=chapters[Math.min(2,record.episode)];
        const ending=record.long?.ending,closed=ending&&(event.long.outcomes[ending]?.title??'Left unfinished');
        place.textContent=(paused?chapters[paused.episode]:next).place+' · '+event.contact;
        status.textContent=run?.id===event.id?'CHAPTER '+(run.episode+1)+'/3 · IN PROGRESS':paused?'PAUSED · CHAPTER '+(paused.episode+1)+'/3 · RESUME AT '+chapters[paused.episode].place.toUpperCase():
          record.completed?'CLOSED · '+(closed||'SETTLED').toUpperCase():record.episode>0?'CHAPTER '+(record.episode+1)+'/3 · '+(state.rare.eligibleTime>=record.nextAt?'READY':'RETURN LATER'):'MET · '+event.contact;
        const recap=document.createElement('ul');recap.className='rare-record-recap';
        recap.replaceChildren(...(record.long?.recap??[]).slice(-3).map(text=>{const item=document.createElement('li');item.textContent=text;return item;}));
        li.className='rare-chapter-entry';
        const heading=document.createElement('div');heading.className='rare-chapter-heading';
        heading.innerHTML=sign(encounterSign(event.id));heading.append(title);
        li.dataset.state=run?.id===event.id?'active':paused?'paused':record.completed?'closed':'known';
        li.append(heading,place,outcome,status);if(recap.childElementCount)li.append(recap);return li;
      }
      status.textContent=run?.id===event.id?'IN PROGRESS · VISIT '+(run.episode+1):record.completed?'CLOSED':record.episode>0?'ANOTHER VISIT · '+event.contact:'MET · '+event.contact;
      li.append(title,place,outcome,status);return li;
    }));
  }
  updateHud(refs:Record<string,HTMLElement>,state:GameState){
    const run=state.rare.active;if(!run)return;
    const definition=rareDefinition(run.id);
    if(!definition)return;
    const ambition=isAmbition(run.id);
    refs['objective-id'].textContent=run.owner.toUpperCase()+(ambition?' / AMBITIONS':definition.long?' / '+definition.title.toUpperCase():' / ENCOUNTER');
    refs['objective-count'].textContent=ambition?'PERSONAL STORY':definition.long?'CHAPTER '+(run.episode+1)+'/3':definition.episodes>1?'VISIT '+(run.episode+1):'IN PROGRESS';
    refs['objective-count'].classList.remove('urgent','stroke-ready');
  }
  dispose(){this.abort.abort();this.header.remove();this.controls.remove();this.recordSection.remove();this.ambitionSection.remove();}
}
