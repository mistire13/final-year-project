// Exercise the real receiving form with synthetic accounts and delayed responses.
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
const transpile=file=>ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.React}}).outputText;
const ui=add('ui',`
  const React=require('react');
  exports.Button=({variant,...props})=>React.createElement('button',props);
  exports.Badge=({children})=>React.createElement('span',null,children);
  exports.Card=({children})=>React.createElement('section',null,children);
`,{'react':react});
const api=add('api',`
  exports.apiError=e=>e.message;
  exports.portalClient={
    get:async url=>({data:url.endsWith('/settings')?window.settings:{items:[]}}),
    put:(url,body,{signal})=>new Promise((resolve,reject)=>{
      window.calls.push(body);
      signal.addEventListener('abort',()=>reject(Error('timeout')));
      window.fail=status=>reject({response:{status},message:'Invalid receiving account'});
      window.finish=()=>{
        window.settings={version:body.version+1,accounts:body.accounts};
        resolve({data:window.settings});
      };
    })
  };
`);
const component=add('accounts',transpile(path.resolve(__dirname,'../src/portal/DaycarePaymentManagement.web.tsx')),{
 'react':react,'../context/LanguageContext':lang,'./ui.web':ui,'./api':api,
 '../types/daycarePayments':add('payments','exports.receiptStatusLabel=String;'),
 './VeritasReceiptDetails.web':add('details','exports.default=()=>null;'),
});
const bundle=`(()=>{const process={env:{NODE_ENV:'production'}};const modules=[${modules.map(m=>`[function(require,module,exports){${m.source}\n},${JSON.stringify(m.deps)}]`).join(',')}];const cache={};function load(id){if(cache[id])return cache[id].exports;const m=cache[id]={exports:{}};modules[id][0](name=>load(modules[id][1][name]),m,m.exports);return m.exports;}const React=load(${react});load(${dom}).createRoot(document.getElementById('root')).render(React.createElement(load(${component}).default));})();`;
async function main(){
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {
  const page=await browser.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror',error=>console.error(error.message));
  await page.setContent('<div id="root"></div>');
  await page.evaluate(()=>{
    window.settings={version:0,accounts:{}};
    window.calls=[];
    const timer=window.setTimeout.bind(window);
    window.setTimeout=(fn,delay,...args)=>timer(fn,delay===20000?1200:delay,...args);
  });
  await page.addScriptTag({content:bundle});
  const form=page.locator('form').filter({has:page.locator('fieldset')});
  const reason=form.locator('textarea');
  const submit=form.locator('button[type=submit]');
  await form.locator('fieldset').first().locator('input[type=checkbox]').check();
  const fields=form.locator('fieldset').first().locator('input:not([type=checkbox])');
  await fields.first().fill('Test Center');
  await fields.last().fill('12345678');
  await reason.fill('New account for tuition');
  await submit.click();
  await page.getByText('Saving…',{exact:true}).waitFor();
  assert(await submit.isDisabled());
  await form.evaluate(f=>f.requestSubmit());
  assert.equal(await page.evaluate(()=>window.calls.length),1);
  await page.evaluate(()=>window.finish());
  await form.getByText(/Receiving accounts saved/).waitFor();
  assert.equal(await reason.inputValue(),'');
  assert.notEqual(await submit.evaluate(b=>getComputedStyle(b).cursor),'wait');
  await reason.fill('Change account again');
  assert.equal(await form.getByText(/Receiving accounts saved/).count(),0);
  for(const status of [422,409,0]){
    await submit.click();
    if(status)await page.evaluate(code=>window.fail(code),status);
    await page.getByRole('alert').filter({hasText:status===422?/Invalid receiving/:status===409?/changed elsewhere/:/could not be confirmed/}).waitFor();
    assert(await submit.isEnabled());
    assert.equal(await reason.inputValue(),'Change account again');
  }
  await submit.click();
  assert.equal(await page.evaluate(()=>window.calls.at(-1).version),1);
  await page.evaluate(()=>window.finish());
  await form.getByText(/Receiving accounts saved/).waitFor();
  console.log('PASS: success, duplicate prevention, validation, conflict, timeout and retry');
 } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
