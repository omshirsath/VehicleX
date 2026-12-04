import { asyncHandler } from '../utils/asyncHandler.js';
import { chatService } from '../services/chatService.js';

export const chatController = {
  sendMessage: asyncHandler(async (req, res) => {
    const data = await chatService.sendMessage(
      req.tenantContext.repo,
      req.tenantContext.garage,
      req.user,
      req.body || {}
    );
    res.status(200).json({ success: true, data });
  }),

  requestHandover: asyncHandler(async (req, res) => {
    const data = await chatService.requestHandover(
      req.tenantContext.repo,
      req.tenantContext.garage,
      req.user,
      req.body || {}
    );
    res.status(200).json({ success: true, data });
  }),
};
