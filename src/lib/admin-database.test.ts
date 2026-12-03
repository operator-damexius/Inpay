import { describe, expect, it } from 'vitest';
import { EJSON } from 'bson';
import AttendanceRequest from '@/models/AttendanceRequest';
import Stocktake from '@/models/Stocktake';
import {
  BACKUP_COLLECTIONS,
  BACKUP_FORMAT,
  BACKUP_VERSION,
  parseBackup,
} from './admin-database';

describe('database backup versioning', () => {
  it('preserves new workflow collections when restoring a version 6 backup', () => {
    const newCollections = new Set([
      AttendanceRequest.collection.name,
      Stocktake.collection.name,
    ]);
    const collections = Object.fromEntries(
      BACKUP_COLLECTIONS
        .filter((name) => !newCollections.has(name))
        .map((name) => [name, []])
    );
    const archive = {
      format: BACKUP_FORMAT,
      version: 6,
      createdAt: new Date(),
      database: 'Inpay',
      collections,
    };

    const parsed = parseBackup(Buffer.from(EJSON.stringify(archive)));

    expect(parsed.version).toBe(BACKUP_VERSION);
    expect(parsed.collections).not.toHaveProperty(AttendanceRequest.collection.name);
    expect(parsed.collections).not.toHaveProperty(Stocktake.collection.name);
  });

  it('includes workflow collections in current backups', () => {
    const collections = Object.fromEntries(BACKUP_COLLECTIONS.map((name) => [name, []]));
    const parsed = parseBackup(Buffer.from(EJSON.stringify({
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      createdAt: new Date(),
      database: 'Inpay',
      collections,
    })));

    expect(parsed.collections).toHaveProperty(AttendanceRequest.collection.name);
    expect(parsed.collections).toHaveProperty(Stocktake.collection.name);
  });
});
