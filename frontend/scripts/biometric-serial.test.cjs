const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const path = require('node:path');
const source = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/services/biometricSerial.ts'), 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const ctx = {exports:{},require:(id)=>(id==='../i18n'?{getActiveLocale:()=>'en'}:require(id)),setTimeout,clearTimeout,TextEncoder,TextDecoderStream,window:{},navigator:{serial:{}}};
vm.runInNewContext(source,ctx);
const Scanner = ctx.exports.BiometricSerialManager;
const nextAvailableSlot = ctx.exports.nextAvailableSlot;

test('clearing a slot sends only that slot and requires its exact acknowledgment', async () => {
  const s = new Scanner();
  s.status = 'ready'; s.sensorCapacity = 1000; s.port = {close: async () => {}};
  const commands = [];
  s.writeLine = async command => { commands.push(command); };
  const replies = ['DELETED 9', 'DELETED 7'];
  s.nextLine = async () => replies.shift();
  assert.equal(await s.deleteSlot(7), true);
  assert.deepEqual(commands, ['DELETE 7']);
  assert.equal(replies.length, 0);
  await assert.rejects(s.deleteSlot(301), /valid fingerprint sensor slot/);
  assert.equal(commands.length, 1);
  s.nextLine = async () => 'ERROR DELETE 1';
  await assert.rejects(s.deleteSlot(8), /could not be cleared/);
  assert.equal(s.getStatus(), 'disconnected');
});

test('slot suggestions skip database and sensor occupancy without overwriting',()=>{
  assert.equal(nextAvailableSlot([1,2,4]),3);
  assert.equal(nextAvailableSlot([1,2,3,4],4),null);
  assert.equal(nextAvailableSlot(Array.from({length:300},(_,i)=>i+1),1000),null);
});
test('multiple previously authorized ports require an explicit scanner selection',async()=>{
  const s = new Scanner(); let opened = false;
  const original = ctx.navigator.serial;
  ctx.navigator.serial = {getPorts: async () => [{},{}]};
  s.openPort = async () => {opened=true;return true;};
  try {
    assert.equal(await s.autoConnect(),false);
    assert.equal(opened,false);
    assert.equal(s.getStatus(),'disconnected');
  } finally {ctx.navigator.serial=original;}
});

test('serial lines are buffered across chunks and multiple fast responses',async()=>{
  const s = new Scanner();
  s.handleIncomingChunk('PROMPT PLACE_');
  s.handleIncomingChunk('FINGER\r\nMATCH 5 92\n');
  assert.equal(await s.nextLine(50),'PROMPT PLACE_FINGER');
  assert.equal(await s.nextLine(50),'MATCH 5 92');
});
test('timed out listeners do not consume the next response',async()=>{
  const s = new Scanner();
  await assert.rejects(s.nextLine(5),/timed out/);
  const next = s.nextLine(100);
  s.handleIncomingChunk('READY 300 1\n');
  assert.equal(await next,'READY 300 1');
});
test('disconnect immediately rejects a pending scanner operation',async()=>{
  const s = new Scanner();
  const next = s.nextLine(1000);
  await s.disconnect();
  await assert.rejects(next,/disconnected/);
});
test('failed port cleanup is reported instead of claiming a clean disconnect',async()=>{
  const s = new Scanner(); s.status='ready'; s.port={close:async()=>{throw Error('port busy');}};
  await assert.rejects(s.disconnect(),/port busy/);
  assert.equal(s.getStatus(),'error');
});
test('an immediate scanner response is not lost and enrollment must confirm the correct slot',async()=>{
  const s = new Scanner(); s.status='ready'; s.port={close:async()=>{}};
  s.writeLine = async command => { assert.equal(command,'ENROLL 7'); s.handleIncomingChunk('PROMPT PLACE_FINGER_1\nENROLLED 7\n'); };
  const prompts=[]; const result=await s.enroll(7,p=>prompts.push(p));
  assert.equal(result.success,true); assert.equal(result.slotId,7); assert.equal(prompts[0],'PLACE_FINGER');
  s.writeLine = async () => s.handleIncomingChunk('ENROLLED 8\n');
  await assert.rejects(s.enroll(7),/different enrollment slot/);
  await assert.rejects(s.enroll(0),/valid fingerprint sensor slot/);
});
test('malformed matches fail and connection loss is not reported as ready',async()=>{
  const s = new Scanner(); s.status='ready'; s.port={close:async()=>{}};
  s.writeLine=async()=>s.handleIncomingChunk('MATCH nonsense 50\n');
  await assert.rejects(s.scan(),/invalid match response/);
  s.status='ready'; s.port={close:async()=>{}}; s.writeLine=async()=>{s.port=null;throw Error('cable removed');};
  await assert.rejects(s.scan(),/cable removed/);
  assert.equal(s.getStatus(),'disconnected');
});
test('unmatched, cancelled and sensor errors do not become successful scans',async()=>{
  const s = new Scanner(); s.status='ready'; s.port={close:async()=>{}};
  for (const response of ['NO_MATCH','CANCELLED','ERROR SENSOR_UNAVAILABLE']) {
    s.writeLine=async()=>s.handleIncomingChunk(response+'\n');
    const result=await s.scan();
    assert.equal(result.match,false);
    assert.equal(result.slotId,undefined);
  }
});
test('a port is ready only after the sensor responds to STATUS',async()=>{
  const s = new Scanner();
  const port = {open:async()=>{},close:async()=>{},readable:{},writable:{}};
  s.startReading=async()=>{};
  s.writeLine=async command=>{assert.equal(command,'STATUS'); s.handleIncomingChunk('ANKELBA_FINGERPRINT 1\nREADY 300 2\n');};
  assert.equal(await s.openPort(port),true);
  assert.equal(s.getStatus(),'ready');
  assert.equal(s.getSlotLimit(),299);
  await s.disconnect();
  assert.equal(s.getSlotLimit(),null);
  const broken = new Scanner(); let closed = false;
  broken.startReading=async()=>{};
  broken.writeLine=async()=>broken.handleIncomingChunk('ERROR SENSOR_UNAVAILABLE\n');
  assert.equal(await broken.openPort({open:async()=>{},close:async()=>{closed=true;},readable:{},writable:{}}),false);
  assert.equal(broken.getStatus(),'error'); assert.equal(closed,true);
});
test('scanner capacity limits enrollment and invalid capacity fails connection',async()=>{
  const limited = new Scanner(); limited.sensorCapacity=4; limited.status='ready'; limited.port={close:async()=>{}};
  await assert.rejects(limited.enroll(4),/valid fingerprint sensor slot/);
  limited.writeLine=async()=>limited.handleIncomingChunk('ENROLLED 3\n');
  assert.equal((await limited.enroll(3)).success,true);
  const invalid = new Scanner(); invalid.startReading=async()=>{};
  invalid.writeLine=async()=>invalid.handleIncomingChunk('READY 0 5\n');
  assert.equal(await invalid.openPort({open:async()=>{},close:async()=>{},readable:{},writable:{}}),false);
  assert.equal(invalid.getStatus(),'error');
});
test('disconnect releases the read stream before closing so the same port can reconnect',async()=>{
  let controller; let isOpen = false; let closeCount = 0;
  const port = {
    async open() {
      if (isOpen) throw Error('already open');
      isOpen = true;
      this.readable = new ReadableStream({start(c){controller=c;}});
      this.writable = new WritableStream({write(data){
        const command = new TextDecoder().decode(data).trim();
        if (command === 'STATUS') controller.enqueue(new TextEncoder().encode('READY 1000 5\r\n'));
        if (command === 'SCAN') controller.enqueue(new TextEncoder().encode('PROMPT PLACE_FINGER\r\nMATCH 5 92\r\n'));
        if (command === 'ENROLL 7') controller.enqueue(new TextEncoder().encode('PROMPT PLACE_FINGER_1\r\nPROMPT REMOVE_FINGER\r\nPROMPT PLACE_SAME_FINGER\r\nENROLLED 7\r\n'));
      }});
    },
    async close() {
      if (this.readable.locked || this.writable.locked) throw Error('port still locked');
      isOpen = false; closeCount++;
    },
  };
  const s = new Scanner();
  assert.equal(await s.openPort(port),true);
  const prompts=[];
  const scan = await s.scan(p => prompts.push(p));
  assert.equal(scan.match,true); assert.equal(scan.slotId,5); assert.equal(prompts[0],'PLACE_FINGER');
  const enrollment=[];
  assert.equal((await s.enroll(7,p => enrollment.push(p))).success,true);
  assert.equal(enrollment.join(','),'PLACE_FINGER,REMOVE_FINGER,PLACE_SAME_FINGER');
  await s.disconnect();
  assert.equal(closeCount,1);
  assert.equal(await s.openPort(port),true);
  await s.disconnect();
  assert.equal(closeCount,2);
});

test('openPort recovers already-open ports and exposes clear diagnostics on busy COM errors', async () => {
  const s = new Scanner();
  const alreadyOpenPort = {
    open: async () => {
      const err = new Error('The port is already open.');
      err.name = 'InvalidStateError';
      throw err;
    },
    setSignals: async () => {},
    close: async () => {},
    readable: {},
    writable: {},
  };
  s.startReading = async () => {};
  s.writeLine = async () => s.handleIncomingChunk('ANKELBA_FINGERPRINT 1\nREADY 300 4\n');
  assert.equal(await s.openPort(alreadyOpenPort), true);
  assert.equal(s.getStatus(), 'ready');
  assert.equal(s.getDetail(), '');

  const busy = new Scanner();
  const busyPort = {
    open: async () => {
      const err = new Error('Failed to open serial port.');
      err.name = 'NetworkError';
      throw err;
    },
    close: async () => {},
  };
  assert.equal(await busy.openPort(busyPort), false);
  assert.equal(busy.getStatus(), 'error');
  assert.match(busy.getDetail(), /Arduino Serial Monitor/i);
});
