/** The color pass and reflection pass sample the same depressions in world metres. */
export const weatherNoise = `
float cityHash(vec2 p) {
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float cityNoise(vec2 p) {
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(cityHash(i),cityHash(i+vec2(1,0)),f.x),mix(cityHash(i+vec2(0,1)),cityHash(i+1.),f.x),f.y);
}`;

export const roadWater = `
vec2 streetAxes(vec2 p) { return abs(mod(p+40.,80.)-40.); }
float standingWater(vec2 p,float wet,float inlet) {
  vec2 street=streetAxes(p);
  float edge=min(street.x,street.y);
  vec2 course=street.x<street.y ? p : p.yx;
  float basin=.54*cityNoise(course*vec2(.52,.14))+.30*cityNoise(p*.16)+.16*cityNoise(p*1.23);
  float gutter=smoothstep(4.9,6.7,edge)*(1.-smoothstep(7.,7.8,edge));
  basin+=gutter*(.12+.18*inlet)+.08*inlet;
  return smoothstep(.96-.50*wet,1.04-.49*wet,basin)*wet;
}`;

const fract = (value: number) => value - Math.floor(value);
const blend = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (low: number, high: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
};

function roadHash(x: number, z: number): number {
  const a = fract(x * .1031), b = fract(z * .1031);
  const mix = a * (b + 33.33) + b * (a + 33.33) + a * (a + 33.33);
  return fract((a + b + 2 * mix) * (a + mix));
}

function roadNoise(x: number, z: number): number {
  const ix = Math.floor(x), iz = Math.floor(z);
  const u = smooth(0, 1, fract(x)), v = smooth(0, 1, fract(z));
  return blend(blend(roadHash(ix, iz), roadHash(ix + 1, iz), u),
    blend(roadHash(ix, iz + 1), roadHash(ix + 1, iz + 1), u), v);
}

/** CPU probe for foot and tire contacts. Keep the basin shape in step with standingWater above. */
export function roadWaterDepth(x: number, z: number, wet: number, inlet: number, roofHeight: number): number {
  const axisX = Math.abs(80 * fract((x + 40) / 80) - 40);
  const axisZ = Math.abs(80 * fract((z + 40) / 80) - 40);
  const edge = Math.min(axisX, axisZ);
  const [cross, along] = axisX < axisZ ? [x, z] : [z, x];
  const basin = .54 * roadNoise(cross * .52, along * .14) + .30 * roadNoise(x * .16, z * .16)
    + .16 * roadNoise(x * 1.23, z * 1.23);
  const gutter = smooth(4.9, 6.7, edge) * (1 - smooth(7, 7.8, edge));
  return smooth(.96 - .50 * wet, 1.04 - .49 * wet, basin + gutter * (.12 + .18 * inlet) + .08 * inlet)
    * wet * smooth(-2.5, .15, -roofHeight);
}

export const roadSnow = `
float wheelRut(float across,float along,float noise) {
  float bend=.29*sin(along*.087)+.15*sin(along*.19+2.)+.20*(noise-.5);
  float axle=abs(abs(across+bend)-3.35);
  return 1.-smoothstep(.14,.69,abs(axle-.90));
}
float streetPowder(vec2 p,float cover,float grain) {
  vec2 street=mod(p+40.,80.)-40.;
  float edge=min(abs(street.x),abs(street.y));
  float verge=smoothstep(4.8,6.6,edge+(grain-.5)*1.4);
  float salt=cityNoise(p*vec2(.31,.39));
  float tracks=max(wheelRut(street.x,p.y,grain),wheelRut(street.y,p.x,grain));
  float median=(1.-smoothstep(.45,1.8,edge))*(.33+.67*salt);
  float junction=1.-smoothstep(5.,12.,max(abs(street.x),abs(street.y)));
  float depth=.095+.59*verge+.24*median+.32*salt+.19*grain;
  depth-=tracks*(.20+.16*salt);
  depth=mix(depth,.09+.19*salt+.08*grain,.94*junction);
  // The base is packed grey snow. Ploughed snow keeps its brighter, ragged edge.
  return cover*clamp(.69*depth+.31*smoothstep(.30,.91,depth),.025,1.);
}`;

/** A drop makes a short crown and two expanding, fading wavefronts. Random centers stay inside each cell. */
export const dropWaves = `
float rainContact(vec2 p,float clock,float intensity) {
  // Rotate and stagger the emitter lattice. Disks die inside their cell, so neighboring
  // impacts can have independent timing without a seam across a mirror-like puddle.
  vec2 grid=mat2(.919,-.395,.395,.919)*p*.91;
  grid.x+=.47*mod(floor(grid.y),2.);
  vec2 id=floor(grid);
  float seed=cityHash(id+7.3);
  vec2 center=.25+.5*vec2(cityHash(id+23.8),cityHash(id+61.));
  float r=length(fract(grid)-center);
  float age=fract(clock*(.72+.76*seed)*(1.+.46*intensity)+seed*17.);
  float aa=clamp(fwidth(r),.012,.07);
  float radius=(.17+.075*seed)*sqrt(age);
  vec2 line=1.-smoothstep(vec2(.009),vec2(.012+aa),abs(r-vec2(radius,radius*.70)));
  float crown=(1.-smoothstep(.012,.025+aa,r))*(1.-smoothstep(.035,.13,age));
  return (line.x+.32*line.y+.8*crown)*(1.-age)*smoothstep(.80-.40*intensity,.93-.40*intensity,seed);
}`;

/** Shallow sheets travel in the same wind frame as the rain. The broad flow and
 * short capillary waves resolve at driving distance without a scrolling texture
 * or a second geometry pass. The second component is broken surface foam. */
export const stormRunoff = `
// Keep this metre-scale field in step with roadWeatherPatch in weather-driving.
// The simulation's icy patches and standing sheets should have a visible cue.
float stormRoadPatch(vec2 p) {
  return .5+.27*sin(p.x*.071+sin(p.y*.043)*1.8)+.23*sin(p.y*.113-p.x*.029);
}
vec2 surfaceRunoff(vec2 p,float clock,float wind) {
  vec2 flow=mat2(.9604,-.2786,.2786,.9604)*p;
  float travel=clock*(.76+.64*wind);
  float channel=cityNoise(flow*vec2(.37,1.65)-vec2(travel*.43,0.));
  float broad=cityNoise(flow*vec2(.17,3.9)-vec2(travel*.70,0.)+vec2(19.3,4.7));
  float phase=flow.x*5.1-flow.y*1.3-travel*5.4+channel*4.8;
  float resolved=1.-smoothstep(.65,2.8,fwidth(phase));
  float ripples=sin(phase)*resolved;
  float wake=smoothstep(.64,.88,broad)*smoothstep(.42,.80,channel);
  return vec2((channel-.5)*.018+(broad-.5)*.011+ripples*.0035,wake);
}`;
