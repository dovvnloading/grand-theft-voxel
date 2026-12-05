import {stormReviewState} from './act-vi-state';
import {STORM_BEATS,type StormBeat} from '../../game/regions/act-vi';
import { WORLD } from '../../game/world';
import { storeCheckpoint, REGIONAL_REVIEW_PREFIX } from '../../game/storage';
if(!import.meta.env.DEV||!['127.0.0.1','localhost'].includes(location.hostname))throw Error('Local review only.');
const form=document.querySelector('form')!;
form.onsubmit=event=>{
  event.preventDefault();
  const data=new FormData(form),crew=data.get('lease')==='crew',guest=data.get('door')==='guest';
  const selected=String(data.get('beat'));
  const s=stormReviewState(crew,guest,data.get('inez')==='yes',Object.hasOwn(STORM_BEATS,selected)?selected as StormBeat:'preparation',data.get('roster')==='earned');
  storeCheckpoint(localStorage,s,WORLD,REGIONAL_REVIEW_PREFIX);
  location.assign('/?review=regional&actVIReview=1&roadReview=1&mix=act-vi&limitFps=24');
};
