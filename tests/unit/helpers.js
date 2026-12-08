import { nyLocalToMs } from '../../src/logic/nytime.js';
export const at = (local) => nyLocalToMs(local);
export const UWS = { lat: 40.7781, lng: -73.9817 }; // Broadway and W 72nd St
export const daily = (r) => ({ mon: [r], tue: [r], wed: [r], thu: [r], fri: [r], sat: [r], sun: [r] });
