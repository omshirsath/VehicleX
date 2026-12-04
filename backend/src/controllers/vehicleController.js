import { asyncHandler } from '../utils/asyncHandler.js';
import { vehicleService } from '../services/vehicleService.js';

export const vehicleController = {
  listMine: asyncHandler(async (req, res) => {
    const data = await vehicleService.listCustomerVehicles(req.user.customerId);
    res.status(200).json({ success: true, data });
  }),

  create: asyncHandler(async (req, res) => {
    const data = await vehicleService.createVehicle(req.user, req.validatedBody);
    res.status(201).json({ success: true, data });
  }),

  update: asyncHandler(async (req, res) => {
    const data = await vehicleService.updateVehicle(req.user, req.params.vehicleId, req.validatedBody);
    res.status(200).json({ success: true, data });
  }),

  setDefault: asyncHandler(async (req, res) => {
    const data = await vehicleService.setDefaultVehicle(req.user, req.params.vehicleId);
    res.status(200).json({ success: true, data });
  }),

  getHistory: asyncHandler(async (req, res) => {
    const data = await vehicleService.getVehicleHistory(
      req.user,
      req.params.vehicleId,
      req.query.garageId
    );
    res.status(200).json({ success: true, data });
  }),
};
