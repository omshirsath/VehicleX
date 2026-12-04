import { asyncHandler } from '../utils/asyncHandler.js';
import { notificationService } from '../services/notificationService.js';

export const notificationController = {
  listMine: asyncHandler(async (req, res) => {
    const data = await notificationService.listForUser(req.user);
    res.status(200).json({ success: true, data });
  }),

  markAllRead: asyncHandler(async (req, res) => {
    const data = await notificationService.markAllRead(req.user);
    res.status(200).json({ success: true, data });
  }),
};
