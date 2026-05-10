const prisma = require('../config/prisma');
const { successResponse, errorResponse } = require('../utils/response');

// ── List rules ─────────────────────────────────────────────────────────────
async function getRules(req, res) {
  const rules = await prisma.clubRule.findMany({
    where: { clubId: req.club.id },
    orderBy: { createdAt: 'asc' },
  });
  return successResponse(res, rules);
}

// ── Create rule ────────────────────────────────────────────────────────────
async function createRule(req, res) {
  const rule = await prisma.clubRule.create({
    data: { ...req.body, clubId: req.club.id },
  });
  return successResponse(res, rule, 201);
}

// ── Update rule ────────────────────────────────────────────────────────────
async function updateRule(req, res) {
  const { id } = req.params;
  const existing = await prisma.clubRule.findFirst({
    where: { id, clubId: req.club.id },
  });
  if (!existing) return errorResponse(res, 'Regel nicht gefunden', 404);

  const rule = await prisma.clubRule.update({ where: { id }, data: req.body });
  return successResponse(res, rule);
}

// ── Delete rule ────────────────────────────────────────────────────────────
async function deleteRule(req, res) {
  const { id } = req.params;
  const existing = await prisma.clubRule.findFirst({
    where: { id, clubId: req.club.id },
  });
  if (!existing) return errorResponse(res, 'Regel nicht gefunden', 404);

  await prisma.clubRule.delete({ where: { id } });
  return successResponse(res, { message: 'Regel gelöscht' });
}

module.exports = { getRules, createRule, updateRule, deleteRule };
