import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isWithinOperatingHours,
  resolveDeviceLockState,
  resolveEffectiveMaintenance,
} from '../src/core/deviceSchedule.js';

test('resolveDeviceLockState keeps a kiosk locked when realtime row is outside operating hours', () => {
  const wib2200 = Date.UTC(2026, 11, 25, 15, 0, 0);
  const lock = resolveDeviceLockState(
    {
      maintenance_mode: false,
      maintenance_message: null,
      operating_hours_enabled: true,
      open_time: '09:00',
      close_time: '21:00',
    },
    {},
    wib2200
  );

  assert.equal(lock.maintenanceModeRaw, false);
  assert.equal(lock.maintenanceMode, true);
  assert.equal(lock.closedBySchedule, true);
});

test('resolveDeviceLockState does not drop a schedule lock after a last_seen heartbeat echo', () => {
  const wib2200 = Date.UTC(2026, 11, 25, 15, 0, 0);
  const previous = resolveDeviceLockState(
    {
      maintenance_mode: false,
      operating_hours_enabled: true,
      open_time: '09:00',
      close_time: '21:00',
    },
    {},
    wib2200
  );
  const echoed = resolveDeviceLockState(
    {
      maintenance_mode: false,
      last_seen_at: '2026-12-25T15:00:05.000Z',
    },
    previous,
    wib2200
  );

  assert.equal(echoed.maintenanceMode, true);
  assert.equal(echoed.closedBySchedule, true);
  assert.equal(echoed.operatingHoursEnabled, true);
});

test('manual maintenance still wins over an open schedule', () => {
  const wib1000 = Date.UTC(2026, 11, 25, 3, 0, 0);
  const lock = resolveEffectiveMaintenance({
    maintenanceMode: true,
    maintenanceMessage: 'Ganti kertas',
    operatingHoursEnabled: true,
    openTime: '09:00',
    closeTime: '21:00',
    nowMs: wib1000,
  });

  assert.equal(lock.effectiveMaintenanceMode, true);
  assert.equal(lock.closedBySchedule, false);
  assert.equal(
    isWithinOperatingHours({
      enabled: true,
      openTime: '09:00',
      closeTime: '21:00',
      nowMs: wib1000,
    }),
    true
  );
});
