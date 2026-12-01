// Isolated browser interaction test: synthetic scanner, API and records; real React component.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const ts=require('typescript');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const modules=[],ids=new Map();
function add(file,source,mapping={}) {
 if(ids.has(file))return ids.get(file);
 const id=modules.length;ids.set(file,id);modules.push(null);
 source ??= fs.readFileSync(file,'utf8');
 const deps={};
 for(const match of source.matchAll(/require\(["']([^"']+)["']\)/g)) {
  const name=match[1];if(deps[name]!==undefined)continue;
  deps[name]=mapping[name] ?? add(require.resolve(name,{paths:[path.dirname(file)]}));
 }
 modules[id]={source,deps};return id;
}
const react=add(require.resolve('react')),dom=add(require.resolve('react-dom/client'));
const lang=add('language',`exports.useLanguage=()=>({locale:'en'});`);
const ui=add('ui',`const React=require('react'); for(const tag of ['Badge','Button','Icon','Person'])exports[tag]=({children,onClick,disabled,...rest})=>React.createElement(tag==='Button'?'button':'span',{onClick,disabled},children);`,{'react':react});
const api=add('api',`exports.apiError=e=>e.message;exports.portalApi={identifyBiometricBySlot:async()=>window.fixture.lookup};`);
const scanner=add('scanner',`exports.biometricSerial={getStatus:()=>window.fixture.scanner?'ready':'unsupported',subscribeStatus:()=>()=>{},autoConnect:async()=>{},scan:async()=>({match:true,slotId:5}),requestPort:async()=>false};`);
const transpile=file=>ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.React}}).outputText;
const helpers=add('helpers',transpile(path.resolve(__dirname,'../src/portal/fingerprintPresentation.ts')));
const component=add('pickup',transpile(path.resolve(__dirname,'../src/portal/PickupVerification.web.tsx')),{
 'react':react,'../context/LanguageContext':lang,'./ui.web':ui,'./api':api,'../services/biometricSerial':scanner,'./fingerprintPresentation':helpers,
});
const bundle=`(()=>{const process={env:{NODE_ENV:'production'}};const modules=[${modules.map(m=>`[function(require,module,exports){${m.source}\n},${JSON.stringify(m.deps)}]`).join(',')}];const cache={};function load(id){if(cache[id])return cache[id].exports;const m=cache[id]={exports:{}};modules[id][0](name=>load(modules[id][1][name]),m,m.exports);return m.exports;}const React=load(${react});load(${dom}).createRoot(document.getElementById('root')).render(React.createElement(load(${component}).PickupVerification,{row:window.fixture.child,data:window.fixture.data,onClose:()=>{window.closed=true},onSave:async body=>{window.calls.push(body);if(window.fixture.fail)throw Error('Save failed');await new Promise(r=>setTimeout(r,150));}}));})();`;
const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jB1kAAAAASUVORK5CYII=';
async function main(){
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try {
  const page=await browser.newPage({viewport:{width:720,height:900}});
  async function mount({photo=pixel,scanner=true,fail=false}={}){
   await page.goto('about:blank');await page.setContent('<div id="root"></div>');
   await page.evaluate(f=>{window.fixture=f;window.calls=[]}, {scanner,fail,child:{id:1,full_name:'Test Child',photo_url:pixel,group_id:1},
    data:{groups:[{id:1,name:'Test Class'}],guardians:[{child_id:1,user_id:2,pickup_authorized:true,relationship:'Parent'}],users:[{id:2,name:'Test Parent',status:'active',photo_url:photo}],guardianRequests:[]},
    lookup:{candidate:{id:2,name:'Test Parent',relationship:'Parent',photo_url:photo,photo_revision:photo?'a'.repeat(64):null}}});
   await page.addScriptTag({content:bundle});
  }
  await mount();await page.getByRole('button',{name:'Scan fingerprint',exact:true}).click();
  await page.getByRole('img',{name:'Authorized guardian: Test Parent'}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Confirm pickup',exact:true}).isEnabled(),false);
  await page.getByRole('checkbox').check();
  await page.getByRole('button',{name:'Confirm pickup',exact:true}).click();
  await page.getByRole('heading',{name:'Pickup confirmed',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.calls.length),1);
  assert.equal(await page.evaluate(()=>window.calls[0].photo_confirmed),true);
  await page.screenshot({path:path.resolve(__dirname,'../../reviews/verification/pickup-success.png')});
  await mount({fail:true});await page.getByRole('button',{name:'Scan fingerprint',exact:true}).click();await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Confirm pickup',exact:true}).click();
  await page.getByRole('alert').filter({hasText:'Save failed'}).waitFor();
  assert.equal(await page.getByRole('heading',{name:'Pickup confirmed',exact:true}).count(),0);
  await mount({photo:null});await page.getByRole('button',{name:'Scan fingerprint',exact:true}).click();
  await page.getByText('Photo not provided',{exact:true}).waitFor();
  assert.equal(await page.getByRole('checkbox').isEnabled(),false);
  await page.getByRole('button',{name:'Manual ID check',exact:true}).click();
  await page.getByRole('checkbox').check();assert.equal(await page.getByRole('button',{name:'Confirm pickup',exact:true}).isEnabled(),false);
  await page.getByRole('textbox').fill('Government photo ID checked against approved guardian record');
  await page.getByRole('button',{name:'Confirm pickup',exact:true}).click();await page.getByRole('heading',{name:'Pickup confirmed',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.calls[0].id_confirmed),true);
  await mount({scanner:false});await page.getByRole('button',{name:'Manual ID check',exact:true}).click();await page.getByRole('combobox').selectOption('user:2');
  await page.getByRole('img',{name:'Authorized guardian: Test Parent'}).waitFor();await page.screenshot({path:path.resolve(__dirname,'../../reviews/verification/manual-photo-check.png')});
  await page.getByRole('checkbox').check();await page.getByRole('textbox').fill('ID checked in person against the approved guardian record');await page.getByRole('button',{name:'Confirm pickup',exact:true}).click();await page.getByRole('heading',{name:'Pickup confirmed',exact:true}).waitFor();
  console.log('PASS: fingerprint/photo confirmation, server error, missing photo/manual fallback, and no-scanner manual checkout.');
 } finally {await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
