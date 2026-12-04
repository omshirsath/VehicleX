import { asyncHandler } from '../utils/asyncHandler.js';
import { tenancyService } from '../services/tenancyService.js';
import { verifyAccessJwt } from '../utils/crypto.js';
import { platformRepository } from '../repositories/platformRepository.js';

export const platformController = {
  listGarages: asyncHandler(async (req, res) => {
    let user = req.user || null;
    if (!user && req.headers.authorization?.startsWith('Bearer ')) {
      const verified = verifyAccessJwt(req.headers.authorization.slice(7).trim());
      if (verified.valid) {
        user = await platformRepository.users.findById(verified.payload.sub);
      }
    }
    const garages = await tenancyService.listGarages({ user });
    res.status(200).json({ success: true, data: garages });
  }),

  createGarage: asyncHandler(async (req, res) => {
    const data = await tenancyService.createGarage(req.user, req.validatedBody);
    res.status(201).json({ success: true, data });
  }),

  updateSubscription: asyncHandler(async (req, res) => {
    const data = await tenancyService.updateSubscription(
      req.user,
      req.params.garageId,
      req.validatedBody
    );
    res.status(200).json({ success: true, data });
  }),

  getDashboard: asyncHandler(async (_req, res) => {
    const data = await tenancyService.getPlatformDashboard();
    res.status(200).json({ success: true, data });
  }),

  getAuditLogs: asyncHandler(async (_req, res) => {
    const data = await tenancyService.getPlatformAuditLogs();
    res.status(200).json({ success: true, data });
  }),
};
