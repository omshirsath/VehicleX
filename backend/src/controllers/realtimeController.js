import { realtimeService } from '../services/realtimeService.js';

export const realtimeController = {
  stream(req, res) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`event: connected\ndata: ${JSON.stringify({ userId: req.user.id, timestamp: new Date().toISOString() })}\n\n`);

    const unsubscribe = realtimeService.addClient({
      res,
      userId: req.user.id,
      role: req.user.role,
      garageId: req.user.garageId,
      customerId: req.user.customerId,
    });

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
      }
    }, 25_000);
    keepAlive.unref?.();

    req.on('close', () => {
      clearInterval(keepAlive);
      unsubscribe();
    });
  },
};
