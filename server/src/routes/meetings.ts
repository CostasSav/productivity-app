import { Router, type ErrorRequestHandler, type Request } from 'express';
import { db } from '../db/database';
import { MeetingError } from '../db/meetings';

// All validation lives in db/meetings.ts and surfaces as MeetingError(400/404).

const meetingError: ErrorRequestHandler = (error, _req, res, next) => {
  if (error instanceof MeetingError) res.status(error.status).json({ error: error.message });
  else next(error);
};

function body(req: Request): Record<string, unknown> {
  return req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
}

const router = Router();

router.get('/', (_req, res) => {
  res.json(db.getMeetings());
});

router.post('/', (req, res) => {
  res.status(201).json(db.createMeeting(body(req)));
});

// Returns { meeting: null } when an external event's record is left empty and removed.
router.patch('/:id', (req, res) => {
  res.json({ meeting: db.updateMeeting(Number(req.params.id), body(req)) });
});

router.delete('/:id', (req, res) => {
  db.deleteMeeting(Number(req.params.id));
  res.status(204).send();
});

router.use(meetingError);

export default router;
