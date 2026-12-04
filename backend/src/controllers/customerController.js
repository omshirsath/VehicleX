import { asyncHandler } from '../utils/asyncHandler.js';
import { customerService } from '../services/customerService.js';

export const customerController = {
  getMe: asyncHandler(async (req, res) => {
    const data = await customerService.getOwnProfile(req.user);
    res.status(200).json({ success: true, data });
  }),

  updateMe: asyncHandler(async (req, res) => {
    const data = await customerService.updateOwnProfile(req.user, req.body || {});
    res.status(200).json({ success: true, data });
  }),

  searchGarageCustomers: asyncHandler(async (req, res) => {
    const data = await customerService.searchGarageCustomers(
      req.tenantContext.repo,
      req.query.q
    );
    res.status(200).json({ success: true, data });
  }),

  createWalkIn: asyncHandler(async (req, res) => {
    const result = await customerService.createWalkInCustomer(
      req.tenantContext.repo,
      req.user,
      req.validatedBody
    );
    res.status(result.deduplicated ? 200 : 201).json({ success: true, data: result });
  }),

  updateGarageCustomer: asyncHandler(async (req, res) => {
    const data = await customerService.updateGarageCustomer(
      req.tenantContext.repo,
      req.user,
      req.params.customerId,
      req.body || {}
    );
    res.status(200).json({ success: true, data });
  }),
};
