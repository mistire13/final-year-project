const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function load(file, modules, socket) {
  const source = fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020,
  }}).outputText;
  const result = {};
  new Function('exports', 'require', 'WebSocket', js)(result, key => {
    assert.ok(key in modules, key);
    return modules[key];
  }, socket);
  return result;
}

test('foreground parent alerts work without Firebase and ignore unrelated updates', async () => {
  const received = [], prefs = {};
  const native = { Platform: { OS:'android' }, AppState: {
    currentState:'active', addEventListener:()=>({remove(){}}),
  }};
  const notifications = load('notifications/notificationService.native.ts', {
    'react-native':native, 'expo-constants':{default:{}}, 'expo-secure-store':{},
    'expo-notifications':{
      setNotificationHandler(){}, AndroidImportance:{HIGH:4}, setNotificationChannelAsync:async()=>{},
      getPermissionsAsync:async()=>({granted:true}), scheduleNotificationAsync:async item=>received.push(item),
    },
    '../api/client':{apiClient:{get:async()=>({data:{notifications:prefs}})}},
    '../i18n':{getActiveLocale:()=> 'en'}, './orderNotice':load('notifications/orderNotice.ts',{}),
  });
  let socket;
  class Socket { constructor(){ socket=this; } close(){} }
  const client = load('services/realtime.ts', {
    'react-native':native, '../utils/host':{getApiBaseUrl:()=> 'https://example.invalid/api'},
    '../notifications/notificationService':notifications,
  }, Socket);
  const stop = client.subscribeRealtime('session',()=>{},9);
  const send = data => socket.onmessage({data:JSON.stringify(data)});
  send({type:'ready'});
  for (const resource of ['store','reports']) send({type:'resource.changed',resource});
  for (const id of [1,2,2]) send({type:'message.changed',messageId:id,senderId:id,recipientId:9});
  send({type:'message.changed',messageId:3,senderId:9,recipientId:1});
  client.alertUnreadMessage('session',2);
  for (const kind of ['report','checkin','pickup','announcement','pickup_request']) {
    send({type:'parent.activity',kind,eventId:1,childId:4});
  }
  for (const orderStatus of ['confirmed','ready_for_pickup']) {
    send({type:'parent.activity',kind:'order',eventId:5,orderStatus,paymentStatus:'paid'});
  }
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(received.map(n=>n.content.data.type).sort(),
    ['announcement','checkin','message','message','order','order','pickup','pickup_request','report']);
  const orders=received.filter(n=>n.content.data.type==='order');
  assert.match(orders[0].content.body,/Payment successful/);
  assert.match(orders[1].content.body,/ready for pickup/);
  prefs.announcements=false;
  send({type:'parent.activity',kind:'announcement',eventId:7});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(received.length,9);
  stop();
});
