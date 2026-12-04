import { asyncHandler } from '../utils/asyncHandler.js';
import { jobService } from '../services/jobService.js';

export const jobController = {
  list: asyncHandler(async (req, res) => {
    const data = await jobService.listJobs(req.tenantContext.repo, req.user);
    res.status(200).json({ success: true, data });
  }),

  getById: asyncHandler(async (req, res) => {
    const data = await jobService.getJobById(
      req.tenantContext.repo,
      req.user,
      req.params.jobId
    );
    res.status(200).json({ success: true, data });
  }),

  checkIn: asyncHandler(async (req, res) => {
    const data = await jobService.checkIn(
      req.tenantContext.repo,
      req.user,
      req.validatedBody
    );
    res.status(201).json({ success: true, data });
  }),

  assignMechanic: asyncHandler(async (req, res) => {
    const data = await jobService.assignMechanic(
      req.tenantContext.repo,
      req.user,
      req.params.jobId,
      { mechanicId: req.body?.mechanicId }
    );
    res.status(200).json({ success: true, data });
  }),

  transitionStatus: asyncHandler(async (req, res) => {
    const data = await jobService.transitionStatus(
      req.tenantContext.repo,
      req.user,
      req.params.jobId,
      req.validatedBody
    );
    res.status(200).json({ success: true, data });
  }),

  updateNotes: asyncHandler(async (req, res) => {
    const data = await jobService.updateNotes(
      req.tenantContext.repo,
      req.user,
      req.params.jobId,
      req.body || {}
    );
    res.status(200).json({ success: true, data });
  }),

  addLine: asyncHandler(async (req, res) => {
    const data = await jobService.addLine(
      req.tenantContext.repo,
      req.user,
      req.params.jobId,
      req.validatedBody
    );
    res.status(201).json({ success: true, data });
  }),

  removeLine: asyncHandler(async (req, res) => {
    const data = await jobService.removeLine(
      req.tenantContext.repo,
      req.user,
      req.params.jobId,
      req.params.lineId
    );
    res.status(200).json({ success: true, data });
  }),

  createEstimate: asyncHandler(async (req, res) => {
    const data = await jobService.createEstimate(
      req.tenantContext.repo,
      req.user,
      req.params.jobId,
      req.validatedBody
    );
    res.status(201).json({ success: true, data });
  }),

  decideEstimate: asyncHandler(async (req, res) => {
    const data = await jobService.decideEstimate(
      req.tenantContext.repo,
      req.user,
      req.params.jobId,
      req.params.estimateId,
      req.body || {}
    );
    res.status(200).json({ success: true, data });
  }),

  hold: asyncHandler(async (req, res) => {
    const data = await jobService.holdOrCancel(
      req.tenantContext.repo,
      req.user,
      req.params.jobId,
      'hold',
      req.body || {}
    );
    res.status(200).json({ success: true, data });
  }),

  cancel: asyncHandler(async (req, res) => {
    const data = await jobService.holdOrCancel(
      req.tenantContext.repo,
      req.user,
      req.params.jobId,
      'cancel',
      req.body || {}
    );
    res.status(200).json({ success: true, data });
  }),
};
