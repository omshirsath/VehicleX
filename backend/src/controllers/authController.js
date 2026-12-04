import { asyncHandler } from '../utils/asyncHandler.js';
import { authService } from '../services/authService.js';
import { env } from '../config/env.js';
import { parseCookies } from '../utils/sanitize.js';

function setRefreshCookie(res, refreshToken) {
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProd,
    path: '/api/v1/auth',
    maxAge: env.refreshTokenTtlDays * 24 * 60 * 60 * 1000,
  });
}

function clearRefreshCookie(res) {
  res.clearCookie('refreshToken', {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProd,
    path: '/api/v1/auth',
  });
}

export const authController = {
  register: asyncHandler(async (req, res) => {
    const data = await authService.registerCustomer(req.validatedBody);
    res.status(201).json({ success: true, data, message: 'OTP sent for account verification' });
  }),

  verifyOtp: asyncHandler(async (req, res) => {
    const result = await authService.verifyOtp(req.validatedBody);
    setRefreshCookie(res, result.refreshToken);
    res.status(200).json({
      success: true,
      data: {
        accessToken: result.accessToken,
        expiresIn: result.expiresIn,
        user: result.user,
      },
    });
  }),

  resendOtp: asyncHandler(async (req, res) => {
    const data = await authService.resendOtp({ userId: req.body?.userId });
    res.status(200).json({ success: true, data });
  }),

  login: asyncHandler(async (req, res) => {
    const result = await authService.login({
      ...req.validatedBody,
      ip: req.ip,
    });
    setRefreshCookie(res, result.refreshToken);
    res.status(200).json({
      success: true,
      data: {
        accessToken: result.accessToken,
        expiresIn: result.expiresIn,
        user: result.user,
      },
    });
  }),

  refresh: asyncHandler(async (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    const refreshToken = cookies.refreshToken || req.body?.refreshToken;
    const result = await authService.refresh({ refreshToken });
    setRefreshCookie(res, result.refreshToken);
    res.status(200).json({
      success: true,
      data: {
        accessToken: result.accessToken,
        expiresIn: result.expiresIn,
        user: result.user,
      },
    });
  }),

  forgotPassword: asyncHandler(async (req, res) => {
    const data = await authService.forgotPassword(req.validatedBody);
    res.status(200).json({
      success: true,
      data,
      message: 'If an account matches that email or mobile, reset instructions have been sent.',
    });
  }),

  resetPassword: asyncHandler(async (req, res) => {
    const data = await authService.resetPassword(req.validatedBody);
    clearRefreshCookie(res);
    res.status(200).json({ success: true, data });
  }),

  acceptInvite: asyncHandler(async (req, res) => {
    const result = await authService.acceptInvite(req.validatedBody);
    setRefreshCookie(res, result.refreshToken);
    res.status(200).json({
      success: true,
      data: {
        accessToken: result.accessToken,
        expiresIn: result.expiresIn,
        user: result.user,
      },
    });
  }),

  logout: asyncHandler(async (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    const data = await authService.logout({
      jti: req.auth?.jti,
      exp: req.auth?.exp,
      refreshToken: cookies.refreshToken || req.body?.refreshToken,
    });
    clearRefreshCookie(res);
    res.status(200).json({ success: true, data });
  }),

  me: asyncHandler(async (req, res) => {
    const data = await authService.getMe(req.user);
    res.status(200).json({ success: true, data });
  }),
};
