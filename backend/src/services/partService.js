import crypto from 'node:crypto';
import { ROLES } from '../constants/roles.js';
import { ERROR_CODES } from '../constants/errors.js';
import { BusinessRuleError, ConflictError, NotFoundError } from '../utils/AppError.js';
import { formatIstDateTime } from '../utils/date.js';
import { auditService } from './auditService.js';

function projectPartForRole(part, role) {
  if (role === ROLES.MECHANIC) {
    const { purchasePrice: _hidden, ...rest } = part;
    return rest;
  }
  return part;
}

export const partService = {
  async listParts(repo, actor, { q = '', category = '', lowStock = false } = {}) {
    const all = await repo.parts.find({});
    const term = String(q).trim().toLowerCase();
    const cat = String(category).trim().toLowerCase();

    return all
      .filter((p) => {
        if (term && !p.name.toLowerCase().includes(term) && !p.sku.toLowerCase().includes(term)) {
          return false;
        }
        if (cat && p.category.toLowerCase() !== cat) return false;
        if (lowStock && p.stock > p.reorderLevel) return false;
        return true;
      })
      .map((p) => ({
        ...projectPartForRole(p, actor.role),
        isLowStock: p.stock <= p.reorderLevel,
      }));
  },

  async createPart(repo, actor, data) {
    const existing = await repo.parts.findOne({ sku: data.sku });
    if (existing) {
      throw new ConflictError(
        `SKU ${data.sku} already exists in this garage.`,
        ERROR_CODES.DUPLICATE_RECORD
      );
    }

    const part = await repo.parts.insert({
      id: `prt-${crypto.randomUUID().slice(0, 8)}`,
      garageId: repo.garageId,
      ...data,
      active: true,
    });

    await repo.stockMovements.insert({
      id: `sm-${crypto.randomUUID().slice(0, 8)}`,
      garageId: repo.garageId,
      partId: part.id,
      type: 'receipt',
      qtyDelta: part.stock,
      balanceAfter: part.stock,
      reason: 'Opening stock on part creation',
      actorName: actor.name,
      timestamp: formatIstDateTime(),
      createdAtMs: Date.now(),
    });

    return part;
  },

  async recordMovement(repo, actor, partId, { type, qtyDelta, reason }) {
    const result = await repo.adjustPartStockAtomic(partId, qtyDelta, {
      allowNegative: false,
    });
    if (result.status === 'not_found') {
      throw new NotFoundError('Part not found');
    }
    if (result.status === 'insufficient') {
      throw new BusinessRuleError(
        'Stock correction cannot take stock below zero.',
        ERROR_CODES.INSUFFICIENT_STOCK,
        { available: result.available }
      );
    }

    const movement = await repo.stockMovements.insert({
      id: `sm-${crypto.randomUUID().slice(0, 8)}`,
      garageId: repo.garageId,
      partId,
      type,
      qtyDelta,
      balanceAfter: result.balanceAfter,
      reason,
      actorName: actor.name,
      timestamp: formatIstDateTime(),
      createdAtMs: Date.now(),
    });

    if (type === 'correction') {
      await auditService.recordGarageAudit(repo, {
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'Stock correction',
        entityType: 'Part',
        entityId: result.part.sku,
        details: `Delta ${qtyDelta}, new balance ${result.balanceAfter}`,
        reason,
      });
    }

    return { part: result.part, movement };
  },

  async getMovements(repo, partId) {
    const part = await repo.parts.findById(partId);
    if (!part) throw new NotFoundError('Part not found');
    const movements = await repo.stockMovements.find(
      { partId },
      { sortField: 'createdAtMs', sortDir: -1 }
    );
    return { part, movements };
  },
};
