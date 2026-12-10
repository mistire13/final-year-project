'use strict';
require('dns').setDefaultResultOrder?.('ipv4first');
require('dotenv').config();
const app = require('./src/app');
const logger = require('./src/config/logger');

const PORT = process.env.PORT || 5000;

const db = require('./src/config/db');
const realtime = require('./src/modules/realtime/hub');
const { acquireInstance, runCoordinatedJob } = require('./src/config/single-instance');
const { databaseConnection } = require('./src/config/database-connection');
let server;
let realtimeHub;
let remindersTimer;
let billingAutomationTimer;
let dueBillingTimer;
let subscriptionChangesTimer;
let pushTimer;
let emailTimer;
let instanceLease;
const TRANSIENT_STARTUP_CODES = new Set(['EAI_AGAIN', 'ENOTFOUND', 'ECONNREFUSED', 'ETIMEDOUT', 'ECONNRESET', '57P03']);
const isTransientStartupError = (err) => Boolean(err && (TRANSIENT_STARTUP_CODES.has(err.code) || /EAI_AGAIN|ENOTFOUND|ECONNREFUSED|ETIMEDOUT/i.test(String(err.message || ''))));
async function verifyRuntimeWithRetry(maxAttempts = 12, delayMs = 2000) {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await db.verifyRuntime();
    } catch (error) {
      if (!isTransientStartupError(error) || attempt === maxAttempts) throw error;
      logger.warn(`Database connection not ready (${error.code || error.message}); retrying (${attempt}/${maxAttempts})...`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}
verifyRuntimeWithRetry().then(() => {
  server = app.listen(PORT, '0.0.0.0', async () => {
    try {
      const controlPool = db.control || db;
      const controlConn = databaseConnection('control');
      if (process.env.NODE_ENV === 'production' && process.env.MULTI_INSTANCE_ENABLED !== 'true') {
        instanceLease = await acquireInstance({
          connection: controlConn,
          onLost: () => { app.locals.instanceReady = false; logger.error('Active instance database lease lost; stopping'); process.exit(1); },
        });
      }
      app.locals.instanceReady = true;
      realtimeHub = realtime.attachRealtime(server, { busPool: controlPool, busConnection: controlConn });
      logger.info(`Ankelba backend running on port ${PORT} [${process.env.NODE_ENV || 'development'}]`);
      if(process.env.NODE_ENV==='development'&&process.env.SUBSCRIPTION_NAME_AMOUNT_TEST_MODE==='true'){
        logger.warn('Subscription name-and-amount test matching is enabled locally; full matching is required before launch.');
      }
      const subscriptionChanges=require('./src/modules/saas/subscription-change-worker').createSubscriptionChangeWorker(db,logger);
      const emailTransport = require('./src/modules/email/transport').mailer;
      if (emailTransport) {
        const emailWorker = require('./src/modules/email/worker').createEmailWorker({ pool: db, transport: emailTransport, logger });
        const runEmail = () => runCoordinatedJob(controlPool, 101, () => emailWorker.run()).catch(() => logger.error('Email worker failed'));
        runEmail(); emailTimer = setInterval(runEmail, 5000); emailTimer.unref();
      }
      const pushWorker=require('./src/modules/notifications/push-worker').createPushWorker({pool:db,logger});
      const runPush=()=>runCoordinatedJob(controlPool, 102, () => pushWorker.run()).catch(()=>logger.error('Push worker failed'));
      runPush();pushTimer=setInterval(runPush,10000);pushTimer.unref();
      const activateChanges=()=>runCoordinatedJob(controlPool, 103, () => subscriptionChanges.run()).catch(()=>logger.error('Scheduled subscription activation failed'));
      activateChanges();subscriptionChangesTimer=setInterval(activateChanges,60000);subscriptionChangesTimer.unref();
      const billingWorker=require('./src/modules/billing-automation/worker').fromEnvironment(db,logger);
      if(billingWorker){
        const runBilling=()=>runCoordinatedJob(controlPool, 104, () => billingWorker.run()).catch(()=>logger.error('Billing automation worker failed'));
        runBilling();billingAutomationTimer=setInterval(runBilling,15*60*1000);billingAutomationTimer.unref();
      }
      const dueBillingWorker=require('./src/modules/finances/due-worker').createDueBillingWorker({pool:db,logger});
      const runDueBilling=()=>runCoordinatedJob(controlPool, 106, () => dueBillingWorker.run()).catch(()=>logger.error('Due billing check worker failed'));
      runDueBilling();dueBillingTimer=setInterval(runDueBilling,15*60*1000);dueBillingTimer.unref();
      if (process.env.SUBSCRIPTION_REMINDERS_ENABLED === 'true') {
        const worker = require('./src/modules/saas/subscription-reminders').fromEnvironment(db.control, logger);
        if (!worker) logger.warn('Subscription reminder emails are disabled: SMTP configuration is incomplete');
        else {
          const run = () => runCoordinatedJob(controlPool, 105, () => worker.run()).catch(error => logger.error('Subscription reminder worker failed', {message:error.message}));
          run();
          remindersTimer = setInterval(run, 15 * 60 * 1000);
          remindersTimer.unref();
        }
      }
    } catch (error) { logger.error('Application activation failed', { message: error.message }); process.exit(1); }
  });
}).catch(async error => {
  logger.error('Database security verification failed; server was not started', { message: error.message });
  await db.closeAll();
  process.exitCode = 1;
});

// Graceful shutdown — close pool connections on SIGTERM/SIGINT
process.on('SIGTERM', () => {
  clearInterval(emailTimer);
  clearInterval(remindersTimer);
  clearInterval(billingAutomationTimer);
  clearInterval(dueBillingTimer);
  clearInterval(subscriptionChangesTimer);
  clearInterval(pushTimer);
  logger.info('SIGTERM received — shutting down gracefully');
  if (!server) return;
  realtimeHub?.close();
  server.close(async () => {
    await db.closeAll();
    await instanceLease?.close();
    logger.info('HTTP server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  clearInterval(emailTimer);
  clearInterval(remindersTimer);
  clearInterval(billingAutomationTimer);
  clearInterval(dueBillingTimer);
  clearInterval(subscriptionChangesTimer);
  clearInterval(pushTimer);
  logger.info('SIGINT received — shutting down gracefully');
  if (!server) return;
  realtimeHub?.close();
  server.close(async () => {
    await db.closeAll();
    await instanceLease?.close();
    logger.info('HTTP server closed');
    process.exit(0);
  });
});
