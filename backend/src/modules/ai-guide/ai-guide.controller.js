'use strict';
/**
 * src/modules/ai-guide/ai-guide.controller.js
 * Controller for AI Parent Guide Assistant.
 */
const svc = require('./ai-guide.service');

const getGuidance = async (req, res, next) => {
  try {
    const result = await svc.getGuidance(req.body, req.user, req.headers['accept-language']);
    res.json(result);
  } catch (e) {
    next(e);
  }
};

const getHistory = async (req, res, next) => {
  try {
    const childId = req.query.child_id ? parseInt(req.query.child_id, 10) : null;
    const sessionId = req.query.session_id ? parseInt(req.query.session_id, 10) : null;
    const history = await svc.getHistory(req.user, childId, sessionId);
    res.json({ history });
  } catch (e) {
    next(e);
  }
};

const listSessions = async (req, res, next) => {
  try {
    const childId = req.query.child_id ? parseInt(req.query.child_id, 10) : null;
    const sessions = await svc.listSessions(req.user, childId);
    res.json({ sessions });
  } catch (e) {
    next(e);
  }
};

const createSession = async (req, res, next) => {
  try {
    const session = await svc.createSession(req.body, req.user);
    res.status(201).json({ session });
  } catch (e) {
    next(e);
  }
};

const deleteSession = async (req, res, next) => {
  try {
    const result = await svc.deleteSession(req.params.id, req.user);
    res.json(result);
  } catch (e) {
    next(e);
  }
};

module.exports = {
  getGuidance,
  getHistory,
  listSessions,
  createSession,
  deleteSession,
};
