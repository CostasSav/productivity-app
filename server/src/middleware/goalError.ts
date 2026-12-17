import type { ErrorRequestHandler } from 'express';
import { GoalError } from '../db/goals';

/** A bad or missing goal link (or goal) answers 400/404; anything else goes to the next handler. */
export const goalError: ErrorRequestHandler = (error, _req, res, next) => {
  if (error instanceof GoalError) res.status(error.status).json({ error: error.message });
  else next(error);
};
