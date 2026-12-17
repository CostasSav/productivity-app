import { Router, type Request } from 'express';
import { db } from '../db/database';
import { goalError } from '../middleware/goalError';

// All validation lives in db/goals.ts and surfaces as GoalError(400/404).

function body(req: Request): Record<string, unknown> {
  return req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
}

const router = Router();

router.get('/', (_req, res) => {
  res.json(db.getGoals());
});

router.post('/', (req, res) => {
  res.status(201).json(db.createGoal(body(req)));
});

// Must be before /:id so "order" is not read as an id.
router.put('/order', (req, res) => {
  db.reorderGoals(body(req));
  res.status(204).send();
});

router.patch('/:id', (req, res) => {
  res.json(db.updateGoal(Number(req.params.id), body(req)));
});

router.delete('/:id', (req, res) => {
  db.deleteGoal(Number(req.params.id));
  res.status(204).send();
});

// Milestone routes answer with the whole goal.
router.post('/:id/milestones', (req, res) => {
  res.status(201).json(db.addGoalMilestone(Number(req.params.id), body(req)));
});

router.put('/:id/milestones/order', (req, res) => {
  res.json(db.reorderGoalMilestones(Number(req.params.id), body(req)));
});

router.patch('/:id/milestones/:milestoneId', (req, res) => {
  res.json(db.updateGoalMilestone(Number(req.params.id), Number(req.params.milestoneId), body(req)));
});

router.delete('/:id/milestones/:milestoneId', (req, res) => {
  res.json(db.deleteGoalMilestone(Number(req.params.id), Number(req.params.milestoneId)));
});

router.use(goalError);

export default router;
