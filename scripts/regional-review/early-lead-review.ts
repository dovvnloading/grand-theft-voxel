import { earlyReviewState } from './early-lead-state';
import { REGIONAL_REVIEW_PREFIX, storeCheckpoint } from '../../game/storage';
import { WORLD } from '../../game/world';
if(!import.meta.env.DEV||!['localhost','127.0.0.1'].includes(location.hostname))throw Error('Local review only.');
const form=document.querySelector('form')!;
form.onsubmit=event=>{
  event.preventDefault();
  const s=earlyReviewState(String(new FormData(form).get('start')));
  storeCheckpoint(localStorage,s,WORLD,REGIONAL_REVIEW_PREFIX+'early-leads:');
  location.assign('/?review=regional&earlyLeadReview=1&roadReview=1&mix=early-leads&limitFps=24');
};
