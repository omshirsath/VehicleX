import { asyncHandler } from '../utils/asyncHandler.js';
import { partService } from '../services/partService.js';

export const partController = {
  list: asyncHandler(async (req, res) => {
    const data = await partService.listParts(req.tenantContext.repo, req.user, {
      q: req.query.q,
      category: req.query.category,
      lowStock: req.query.lowStock === 'true',
    });
    res.status(200).json({ success: true, data });
  }),

  create: asyncHandler(async (req, res) => {
    const data = await partService.createPart(
      req.tenantContext.repo,
      req.user,
      req.validatedBody
    );
    res.status(201).json({ success: true, data });
  }),

  recordMovement: asyncHandler(async (req, res) => {
    const data = await partService.recordMovement(
      req.tenantContext.repo,
      req.user,
      req.params.partId,
      req.validatedBody
    );
    res.status(201).json({ success: true, data });
  }),

  getMovements: asyncHandler(async (req, res) => {
    const data = await partService.getMovements(req.tenantContext.repo, req.params.partId);
    res.status(200).json({ success: true, data });
  }),
};
