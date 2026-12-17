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

// Fixed paths must come before /:id so they are not read as an id.
router.get('/activity', (_req, res) => {
  res.json(db.getGoalActivity());
});

router.get('/settings', (_req, res) => {
  res.json(db.getGoalSettings());
});

router.put('/settings', (req, res) => {
  res.json(db.updateGoalSettings(body(req)));
});

// Weekly review: GET says whether it is due; POST finishes it; /skip puts it away.
router.get('/review', (_req, res) => {
  res.json(db.getGoalReviewState());
});

router.post('/review', (req, res) => {
  res.status(201).json(db.submitGoalReview(body(req)));
});

router.post('/review/skip', (req, res) => {
  res.status(201).json(db.skipGoalReview(body(req)));
});

router.get('/reviews', (_req, res) => {
  res.json(db.getGoalReviews());
});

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
