import { asyncHandler } from '../utils/asyncHandler.js';
import { tenancyService } from '../services/tenancyService.js';
import { ROLES } from '../constants/roles.js';
import { READ_ONLY_SUBSCRIPTION_STATUSES } from '../constants/statuses.js';
import { ForbiddenError } from '../utils/AppError.js';
import { ERROR_CODES } from '../constants/errors.js';

export const garageController = {
  getGarage: asyncHandler(async (req, res) => {
    const { garage } = req.tenantContext;
    if (
      req.user.role === ROLES.CUSTOMER &&
      READ_ONLY_SUBSCRIPTION_STATUSES.has(garage.subscriptionStatus)
    ) {
      throw new ForbiddenError('This garage is not currently active', ERROR_CODES.SUBSCRIPTION_SUSPENDED);
    }
    res.status(200).json({ success: true, data: garage });
  }),

  updateSettings: asyncHandler(async (req, res) => {
    const data = await tenancyService.updateGarageSettings(
      req.tenantContext.repo,
      req.user,
      req.validatedBody
    );
    res.status(200).json({ success: true, data });
  }),

  listStaff: asyncHandler(async (req, res) => {
    const data = await tenancyService.listStaff(req.tenantContext.garageId);
    res.status(200).json({ success: true, data });
  }),

  inviteStaff: asyncHandler(async (req, res) => {
    const data = await tenancyService.inviteStaff(
      req.tenantContext.repo,
      req.user,
      req.validatedBody
    );
    res.status(201).json({ success: true, data });
  }),

  toggleStaffStatus: asyncHandler(async (req, res) => {
    const data = await tenancyService.toggleStaffStatus(
      req.tenantContext.repo,
      req.user,
      req.params.userId,
      req.body || {}
    );
    res.status(200).json({ success: true, data });
  }),
};
