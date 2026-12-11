// Shared definition keeps the mask, surface carpet and instance activation in sync.
export function coverAt(z,progress){return Math.max(0,Math.min(1,progress*1.8-(.5-z/5.2)*.8));}
export const coverGLSL='float coverAt(vec3 p,float progress){return clamp(progress*1.8-(.5-p.z/5.2)*.8,0.,1.);}';
export function approach(current,target,seconds,rate=4.8){return target+(current-target)*Math.exp(-rate*seconds);}
