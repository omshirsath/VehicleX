import { asyncHandler } from '../utils/asyncHandler.js';
import { reportingService } from '../services/reportingService.js';

export const reportingController = {
  getDashboard: asyncHandler(async (req, res) => {
    const data = await reportingService.getDashboard(req.tenantContext.repo);
    res.status(200).json({ success: true, data });
  }),

  getMonthlyReport: asyncHandler(async (req, res) => {
    const format = req.query.format === 'csv' ? 'csv' : 'json';
    const data = await reportingService.getMonthlyReport(req.tenantContext.repo, {
      month: req.query.month,
      from: req.query.from,
      to: req.query.to,
      format,
    });
    if (format === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="vsms-monthly-report.csv"');
      return res.status(200).send(data.csv);
    }
    return res.status(200).json({ success: true, data: data.report });
  }),

  getGarageAuditLogs: asyncHandler(async (req, res) => {
    const data = await reportingService.getGarageAuditLogs(req.tenantContext.repo);
    res.status(200).json({ success: true, data });
  }),
};
