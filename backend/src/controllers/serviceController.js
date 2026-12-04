import { asyncHandler } from '../utils/asyncHandler.js';
import { serviceCatalogueService } from '../services/serviceCatalogueService.js';

export const serviceController = {
  list: asyncHandler(async (req, res) => {
    const data = await serviceCatalogueService.listServices(req.tenantContext.repo, {
      role: req.user.role,
      vehicleType: req.query.vehicleType,
    });
    res.status(200).json({ success: true, data });
  }),

  create: asyncHandler(async (req, res) => {
    const data = await serviceCatalogueService.createService(
      req.tenantContext.repo,
      req.user,
      req.validatedBody
    );
    res.status(201).json({ success: true, data });
  }),

  update: asyncHandler(async (req, res) => {
    const data = await serviceCatalogueService.updateService(
      req.tenantContext.repo,
      req.user,
      req.params.serviceId,
      req.validatedBody
    );
    res.status(200).json({ success: true, data });
  }),
};
