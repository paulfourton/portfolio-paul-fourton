export function renderRatio(width,height,deviceRatio=1,factor=1){
 return Math.min(deviceRatio,1.5,Math.sqrt(1600000/Math.max(1,width*height)))*factor;
}
export class ResolutionGovernor{
 constructor(){this.factor=1;this.mean=16.7;this.samples=0;this.lastChange=0;}
 observe(milliseconds,now){
  // Ignore suspended/background frames and browser wake-up stalls.
  if(milliseconds<4||milliseconds>120)return false;
  this.mean=this.mean*.92+milliseconds*.08;this.samples++;
  if(this.samples<45||now-this.lastChange<1800||this.mean<22||this.factor<=.75)return false;
  this.factor=Math.max(.75,this.factor*.9);this.lastChange=now;this.samples=0;return true;
 }
}
