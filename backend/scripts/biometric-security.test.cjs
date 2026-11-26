'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { once } = require('node:events');
const { enrollSchema, identifySchema } = require('../src/modules/biometric/biometric.validator');
const createLookupLimiter = require('../src/modules/biometric/lookup-limiter');

test('enrollment accepts slot metadata but rejects raw reference data and invalid identifiers', () => {
  assert.ifError(enrollSchema.validate({guardian_link_id:1,slot_id:5,device_id:'R307S'}).error);
  assert.ifError(enrollSchema.validate({guardian_link_id:1,slot_id:5,recover_existing:true,identity_confirmed:true}).error);
  assert.ok(enrollSchema.validate({guardian_link_id:1,slot_id:5,recover_existing:true}).error);
  assert.ok(enrollSchema.validate({guardian_link_id:1,slot_id:5,recover_existing:true,identity_confirmed:false}).error);
  for (const body of [
    {guardian_link_id:1,reference_data:'{"slot_id":5}'},
    {guardian_link_id:1,slot_id:5,reference_data:'private-template'},
    {guardian_link_id:1,slot_id:301}, {guardian_link_id:0,slot_id:5},
    {guardian_link_id:1,slot_id:5,device_id:'x'.repeat(65)},
  ]) assert.ok(enrollSchema.validate(body,{stripUnknown:true}).error);
  assert.ok(identifySchema.validate({child_id:0,slot_id:1}).error);
});

test('scanner lookup is rate limited independently per authenticated staff account', async () => {
  const app = express();
  app.use((req,res,next) => {req.user={daycare_id:1,id:req.headers['x-test-user']}; next();});
  app.post('/lookup',createLookupLimiter({max:2,windowMs:60_000}),(req,res)=>res.sendStatus(204));
  app.post('/manual',(req,res)=>res.sendStatus(204));
  const server = app.listen(0,'127.0.0.1'); await once(server,'listening');
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const post = (path,user) => fetch(base+path,{method:'POST',headers:{'x-test-user':user}});
    assert.equal((await post('/lookup','1')).status,204);
    assert.equal((await post('/lookup','1')).status,204);
    assert.equal((await post('/lookup','1')).status,429);
    assert.equal((await post('/lookup','2')).status,204);
    assert.equal((await post('/manual','1')).status,204);
  } finally {server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
