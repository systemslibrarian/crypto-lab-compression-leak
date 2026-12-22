import './styles.css';
import {LengthOracle,OPTIONS,type Mode,type Observation} from './crypto/oracle.ts';
import { observedLengthClass } from './length-evidence.ts';
import { mountCompressionChallenge } from './student-challenge.ts';
const root=document.getElementById('workbench')!;const oracle=new LengthOracle();
root.innerHTML=`<section class="panel"><p class="eyebrow">Your challenge · recover a pretend token from sizes alone</p><h2>The encryption is right. What does the length reveal?</h2><p>Compression removes repeated text. If a private token and an attacker-controlled guess enter the same compression context, matching guesses may shorten the encrypted response. The attacker reads <strong>only lengths</strong> — not plaintext or a decryption key.</p></section><div class="layout"><section class="panel"><h2>Length-oracle workbench</h2><p>Four fictional candidates have the same number of characters. Each experiment really compresses the response, encrypts it with AES-GCM, and measures the resulting bytes.</p><div class="stack"><label for="mode">Compression configuration<select id="mode"><option value="together">Vulnerable: secret and reflection together</option><option value="separated">Separate gzip dictionaries</option><option value="none">Compression disabled</option></select></label><label for="guess">Your proposed token<input id="guess" value="DUSK-BAT-7" maxlength="24" autocomplete="off" spellcheck="false"></label></div><div class="controls"><button id="probe" disabled>Measure my guess</button><button id="compare" disabled>Compare four equal-length guesses</button><button id="restart" class="secondary">Reset observations</button></div><div class="status" id="status" role="status" aria-live="polite" data-tone="warn"><strong>Preparing AES-256-GCM</strong><p>WebCrypto and CompressionStream run entirely in this browser.</p></div><div class="stat"><b>AES-GCM authentication</b><strong id="auth">Not tested</strong></div></section><section class="panel"><h2>Observed ciphertext sizes</h2><p class="small">These are the full ciphertext byte counts, including the 16-byte authentication tag. The separately supplied 12-byte IV and transport framing are outside this count. Shorter does not always mean correct; real compressors may tie.</p><div id="graph" aria-label="Measured lengths"><p>No probes yet.</p></div><p class="small" id="readout" role="status" aria-live="polite"></p></section></div><section class="panel"><h2>What passed, and what failed?</h2><p data-claim="length" id="negative-claim">A valid AES-GCM authentication tag does not hide information conveyed by ciphertext length. The construction authenticates contents but does not promise to conceal their size.</p><div class="status" id="learning" data-tone="warn"><strong>Run the comparison</strong><p>A smaller ciphertext can expose a pattern even though decryption and authentication succeed.</p></div><details><summary>Actual pipeline, limits and related labs</summary><p><strong>Attacker-controlled input → gzip → AES-256-GCM → ciphertext length.</strong> Compression uses the browser's <code>CompressionStream('gzip')</code>; encryption uses real WebCrypto AES-GCM and a fresh 96-bit IV per query. The 128-bit authentication tag is included in displayed byte counts.</p><p>The synthetic token is hard-coded for a reproducible experiment. This is not a live BREACH exploit, TLS compression, a browser-network probe, or general secret recovery. Equal-length candidates control for direct input-length leakage. Other response data, padding, randomization, and compressor specifics can add noise. Splitting gzip contexts reduces this cross-string signal; it does not hide length in general.</p><p><a href="https://breachattack.com/">BREACH explanation</a> · <a href="https://systemslibrarian.github.io/crypto-lab-aes-modes/">AES Modes</a> · <a href="https://systemslibrarian.github.io/crypto-lab-order-leak/">Order Leak</a></p></details></section>`;
const $=(id:string)=>document.getElementById(id)!;
let observations:Observation[]=[];let ready=false;let busy=false;
function show(title:string,message:string,tone:'safe'|'warn'|'danger'='warn'){const node=$('status');node.dataset.tone=tone;node.replaceChildren();const b=document.createElement('strong');b.textContent=title;const p=document.createElement('p');p.textContent=message;node.append(b,p);}
function render(){let g=$('graph');g.replaceChildren();if(!observations.length){g.removeAttribute('role');g.textContent='No probes yet.';return;}g.setAttribute('role','list');let min=Math.min(...observations.map(o=>o.ciphertextBytes)),max=Math.max(...observations.map(o=>o.ciphertextBytes));for(const x of observations){const line=document.createElement('div');line.className='barrow';line.setAttribute('role','listitem');const t=document.createElement('span');t.textContent=x.guess;const track=document.createElement('div');track.className='bartrack';const bar=document.createElement('div');bar.className='bar';bar.style.width=Math.max(8,(x.ciphertextBytes/(max||1))*100)+'%';track.append(bar);const n=document.createElement('strong');n.textContent=x.ciphertextBytes+' B';line.append(t,track,n);g.append(line);} $('readout').textContent=`Observed range: ${min}–${max} encrypted bytes; difference ${max-min} B. An outside observer learns only lengths; this local teaching page holds the synthetic token and key to verify outcomes.`;}
let measurementVersion = 0;
function clearMeasurements(auth: string) {
  measurementVersion++;
  observations = [];
  render();
  $('auth').textContent = auth;
  $('readout').textContent = '';
  $('learning').dataset.tone = 'warn';
  $('learning').textContent = 'No verified measurement for the current settings.';
}
async function action(work: (version: number) => Promise<void>) {
  if (!ready || busy) return;
  busy = true;
  clearMeasurements('Awaiting verification');
  const version = measurementVersion;
  show('Measuring', 'Waiting for the authenticated round trip.');
  for (const id of ['probe', 'compare']) ($(id) as HTMLButtonElement).disabled = true;
  try {
    await work(version);
  } catch (error) {
    if (version === measurementVersion) {
      clearMeasurements('No verified measurement');
      show('Probe rejected', error instanceof Error ? error.message : 'Unexpected failure', 'danger');
    }
  } finally {
    busy = false;
    for (const id of ['probe', 'compare']) ($(id) as HTMLButtonElement).disabled = false;
  }
}
function report(list: Observation[], mode: Mode) {
 if (list.length === 0 || list.some(row => !row.verified)) throw new Error('The authenticated round trip could not be verified.');
 observations = list; render();
 $('auth').textContent = 'All ciphertexts decrypted and authenticated successfully';
 const lengthClass = observedLengthClass(list.map(row => row.ciphertextBytes));
 if (lengthClass === 'single') {
  show('MEASURED — ONE SAMPLE','Authentication succeeded, but one ciphertext size alone cannot distinguish candidate secrets. Compare equal-length guesses.','warn');
  $('learning').setAttribute('data-tone','warn');
  $('learning').innerHTML='<strong>One genuine measurement — not enough evidence</strong><p>The observer measured one ciphertext. Run a controlled comparison before making any inference.</p>';
  return;
 }
 if (lengthClass === 'different') {
  if (mode === 'together') {
   show('VERIFIED — LENGTH INFORMATION LEAKS', 'Every AES-GCM authentication passed. Guess-dependent ciphertext sizes differ.', 'danger');
   $('learning').dataset.tone = 'danger';
   $('learning').innerHTML = '<strong>ENCRYPTION VERIFIED — LENGTH INFORMATION LEAKS</strong><p>The cryptographic integrity check succeeded while observable length gave the guesser extra information. That is not a break of AES.</p>';
  } else {
   show('MEASURED — DIFFERENT CIPHERTEXT LENGTHS', 'The authenticated ciphertexts have different lengths in this comparison.', 'warn');
   $('learning').dataset.tone = 'warn';
   $('learning').innerHTML = '<strong>Authenticated — different observed lengths</strong><p>Different lengths alone do not establish which input or mechanism caused the difference. Separating gzip contexts prevents shared compression history between those inputs and can still leave content-dependent lengths.</p>';
  }
  return;
 }
 show('VERIFIED — NO DISTINGUISHING LENGTH HERE', 'These particular equal-length inputs produced the same ciphertext length.', 'safe');
 $('learning').dataset.tone = 'safe';
 $('learning').innerHTML = '<strong>Authenticated — no difference in these observations</strong><p>One equal-length comparison does not establish general length secrecy.</p>';
}
$('probe').addEventListener('click',()=>action(async(version)=>{const m=($('mode') as HTMLSelectElement).value as Mode;const guess=($('guess') as HTMLInputElement).value.toUpperCase().trim();const o=await oracle.observe(guess,m);if(version!==measurementVersion)return;report([o],m);$('readout').textContent+=` Your input was ${guess}; the computed ciphertext was ${o.ciphertextBytes} bytes.`;}));
$('compare').addEventListener('click',()=>action(async(version)=>{const m=($('mode') as HTMLSelectElement).value as Mode;const obs=await oracle.compare(m);if(version!==measurementVersion)return;report(obs,m);const sorted=[...obs].sort((a,b)=>a.ciphertextBytes-b.ciphertextBytes);const best=sorted.filter(x=>x.ciphertextBytes===sorted[0]!.ciphertextBytes);$('readout').textContent+=` Shortest measured candidate${best.length>1?'s':''}: ${best.map(x=>x.guess).join(', ')}. This is evidence, not guaranteed recovery.`;}));
$('mode').addEventListener('change',()=>{clearMeasurements('Not tested with this mode');show('Measurements retired','Configuration changed. Run fresh probes; previous verdict is no longer valid.');});
$('guess').addEventListener('input',()=>{clearMeasurements('Not tested with this guess');show('Measurements retired','Input changed. Run a fresh probe.');});
$('restart').addEventListener('click',()=>{clearMeasurements('Not tested');show('Reset complete','Keys are recreated only when you reload. Nothing was saved.');});
oracle.init().then(()=>{ready=true;($('probe') as HTMLButtonElement).disabled=false;($('compare') as HTMLButtonElement).disabled=false;show('READY — REAL COMPRESSION AND ENCRYPTION','Compare four equal-length candidates, then switch to separate contexts or disabled compression.','safe');}).catch(e=>show('Unsupported runtime',String(e),'danger'));

const challenge = document.getElementById('challenge');
if (challenge) {
  mountCompressionChallenge(challenge);

  // Earlier Challenge links in the Crypto Lab catalog used these two names.
  const openOldLinks = (): void => {
    if (location.hash !== '#student-adversary' && location.hash !== '#attack-challenge') return;
    history.replaceState(null, '', `${location.pathname}${location.search}#challenge`);
    challenge.scrollIntoView({ block: 'start' });
  };
  openOldLinks();
  window.addEventListener('hashchange', openOldLinks);
}
