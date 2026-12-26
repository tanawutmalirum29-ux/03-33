// Original score for 03:33 — "The Empty Hall".
// 16 measures of 3/4, quarter note = 5/6 second (72 BPM).
// A–A'–B–A'' in D minor, with a final A7 pickup resolving to D on the loop.
// All pitches and rhythm are authored for this game; no samples or downloads.
export const SCORE_SECONDS = 40;
const BEAT = SCORE_SECONDS / 48;
const TAU = Math.PI * 2;
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
const smooth = x => { x = Math.max(0, Math.min(1,x)); return x*x*(3-2*x); };

// [beat within bar, MIDI note, accent]. Empty subdivisions let the tines
// resonate; a motif returns with different endings rather than random pings.
export const BOX_MELODY = Object.freeze([
  [[0,74,1],[.5,77,.76],[1,81,.92],[2,79,.72],[2.5,77,.67]],
  [[0,76,.90],[1,73,.72],[1.5,76,.80],[2.5,69,.62]],
  [[0,77,1],[.5,81,.78],[1.5,84,.94],[2.5,81,.72]],
  [[0,79,.87],[.75,77,.70],[1.5,76,.91],[2.5,79,.63]],
  [[0,74,1],[.5,77,.76],[1,81,.90],[1.75,86,.96],[2.5,84,.68]],
  [[0,81,.94],[1,77,.77],[1.5,79,.68],[2.5,81,.72]],
  [[0,82,.94],[.5,81,.67],[1,79,.85],[2,77,.74],[2.5,79,.66]],
  [[0,76,.91],[.5,79,.73],[1,85,.94],[2,81,.80]],
  [[0,77,.91],[.5,81,.76],[1,86,1],[2,84,.70],[2.5,81,.65]],
  [[0,82,.90],[1,77,.75],[1.5,74,.81],[2.5,77,.68]],
  [[0,79,.91],[.5,82,.77],[1,86,.94],[2,84,.72],[2.5,82,.67]],
  [[0,76,.95],[.75,85,.91],[1.5,81,.78],[2.5,79,.64]],
  [[0,74,1],[.5,77,.76],[1,81,.92],[2,79,.72],[2.5,77,.67]],
  [[0,76,.92],[.5,81,.75],[1,79,.80],[2,76,.72],[2.5,73,.65]],
  [[0,70,.85],[.5,74,.75],[1,77,.90],[2,76,.74],[2.5,74,.68]],
  [[0,73,.90],[.5,76,.73],[1,79,.88],[2,76,.71],[2.5,73,.75]],
]);
const CHORDS = [
  [50,57,65], [52,57,61], [53,60,65], [48,55,64],
  [50,57,65], [45,53,60], [43,58,62], [45,52,61],
  [50,57,65], [46,53,62], [43,58,62], [45,52,61],
  [50,57,65], [45,52,61], [46,53,62], [45,52,67],
];

export function composeScore(rate = 12000) {
  const length = Math.round(rate * SCORE_SECONDS), dry = new Float32Array(length);
  const tines = new Map();
  // A struck tine is tonal, not white noise. The fundamental rings longest;
  // nearly-harmonic metallic overtones die away much faster. Skip overtones
  // above Nyquist at low device rates instead of creating aliased hiss.
  function tine(note, soft) {
    const key = note + ":" + soft;
    if (tines.has(key)) return tines.get(key);
    const freq = midi(note), duration = soft ? 2.75 : 3.2;
    const count = Math.ceil(duration * rate), wave = new Float32Array(count);
    const partials = [
      [1,.76,soft?1.78:2.0], [2.003,.17,5.3], [3.011,.07,8.7],
      [4.17,.029,13.5], [5.38,.013,23],
    ].filter(([ratio]) => freq * ratio < rate * .45);
    // One oscillator recurrence per partial avoids millions of expensive
    // trig/exp operations on the mobile gesture that unlocks audio.
    for (const [ratio,weight,decay] of partials) {
      const step=TAU*freq*ratio/rate, sd=Math.sin(step), cd=Math.cos(step);
      const fall=Math.exp(-decay/rate);
      let sn=0, cs=1, amp=weight;
      for (let i=0;i<count;i++) {
        wave[i]+=amp*sn;
        const next=sn*cd+cs*sd;
        cs=cs*cd-sn*sd;sn=next;amp*=fall;
      }
    }
    for (let i=0;i<count;i++) {
      const t=i/rate;
      wave[i]*=smooth(t/.007)*smooth((duration-t)/.28);
    }
    tines.set(key,wave);return wave;
  }
  function add(start,note,volume,soft=false) {
    const wave=tine(note,soft), offset=Math.round(start*rate)%length;
    // Circular rendering includes the previous phrase's decay at time zero.
    // The ending is part of an ongoing phrase, not a fade to silence.
    for(let i=0;i<wave.length;i++) dry[(offset+i)%length]+=volume*wave[i];
  }
  BOX_MELODY.forEach((bar,index) => {
    const start=index*3*BEAT;
    for (const [beat,note,accent] of bar) add(start+beat*BEAT,note,.215*accent);
    const [root,fifth,third]=CHORDS[index];
    add(start,root,.115,true);
    add(start+BEAT,fifth,.073,true);
    add(start+2*BEAT,third,.069,true);
    // A tiny glint in the answering phrase, leaving room for the top line.
    if(index===3||index===7||index===11||index===15)
      add(start+2.5*BEAT,fifth+12,.035,true);
  });
  const samples=new Float32Array(length);
  const reflections=[[Math.round(rate*.083),.13],[Math.round(rate*.191),.095],[Math.round(rate*.317),.065]];
  let peak=0,square=0;
  for(let i=0;i<length;i++){
    let value=dry[i];
    for(const [delay,gain] of reflections)value+=gain*dry[(i-delay+length)%length];
    samples[i]=value;peak=Math.max(peak,Math.abs(value));square+=value*value;
  }
  const norm=Math.min(.70/Math.max(.001,peak),.19/Math.max(.001,Math.sqrt(square/length)));
  for(let i=0;i<length;i++)samples[i]*=norm;
  return samples;
}
