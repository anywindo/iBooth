const HHMM_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

function parseTimeToMinutes(value) {
  if (!value || !HHMM_REGEX.test(value)) return null;
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
}

function getWibMinutesSinceMidnight(nowMs) {
  const wibDate = new Date(nowMs + 7 * 3600 * 1000);
  return wibDate.getUTCHours() * 60 + wibDate.getUTCMinutes();
}

export function isWithinOperatingHours({
  enabled,
  openTime,
  closeTime,
  nowMs = Date.now(),
} = {}) {
  if (!enabled) return true;
  const openMin = parseTimeToMinutes(openTime);
  const closeMin = parseTimeToMinutes(closeTime);
  if (openMin === null || closeMin === null || openMin === closeMin) {
    return true;
  }

  const nowMin = getWibMinutesSinceMidnight(nowMs);
  if (openMin < closeMin) {
    return nowMin >= openMin && nowMin < closeMin;
  }
  return nowMin >= openMin || nowMin < closeMin;
}

export function resolveEffectiveMaintenance({
  maintenanceMode,
  maintenanceMessage,
  operatingHoursEnabled,
  openTime,
  closeTime,
  nowMs = Date.now(),
} = {}) {
  if (maintenanceMode) {
    return {
      effectiveMaintenanceMode: true,
      effectiveMaintenanceMessage: maintenanceMessage ?? null,
      closedBySchedule: false,
    };
  }

  const withinHours = isWithinOperatingHours({
    enabled: operatingHoursEnabled,
    openTime,
    closeTime,
    nowMs,
  });

  if (!withinHours) {
    return {
      effectiveMaintenanceMode: true,
      effectiveMaintenanceMessage:
        maintenanceMessage ||
        `Mesin sedang tutup di luar jam operasional (${openTime}–${closeTime} WIB)`,
      closedBySchedule: true,
    };
  }

  return {
    effectiveMaintenanceMode: false,
    effectiveMaintenanceMessage: maintenanceMessage ?? null,
    closedBySchedule: false,
  };
}

export function readScheduleFields(source, fallback = {}) {
  const row = source && typeof source === 'object' ? source : {};
  return {
    maintenanceModeRaw:
      typeof row.maintenance_mode === 'boolean'
        ? row.maintenance_mode
        : typeof row.maintenanceModeRaw === 'boolean'
          ? row.maintenanceModeRaw
          : Boolean(fallback.maintenanceModeRaw),
    maintenanceMessageRaw:
      row.maintenance_message !== undefined
        ? row.maintenance_message || null
        : row.maintenanceMessageRaw !== undefined
          ? row.maintenanceMessageRaw || null
          : fallback.maintenanceMessageRaw ?? null,
    operatingHoursEnabled:
      typeof row.operating_hours_enabled === 'boolean'
        ? row.operating_hours_enabled
        : typeof row.operatingHoursEnabled === 'boolean'
          ? row.operatingHoursEnabled
          : Boolean(fallback.operatingHoursEnabled),
    openTime:
      row.open_time !== undefined
        ? row.open_time || null
        : row.openTime !== undefined
          ? row.openTime || null
          : fallback.openTime ?? null,
    closeTime:
      row.close_time !== undefined
        ? row.close_time || null
        : row.closeTime !== undefined
          ? row.closeTime || null
          : fallback.closeTime ?? null,
  };
}

export function resolveDeviceLockState(source, fallback = {}, nowMs = Date.now()) {
  const schedule = readScheduleFields(source, fallback);
  const effective = resolveEffectiveMaintenance({
    maintenanceMode: schedule.maintenanceModeRaw,
    maintenanceMessage: schedule.maintenanceMessageRaw,
    operatingHoursEnabled: schedule.operatingHoursEnabled,
    openTime: schedule.openTime,
    closeTime: schedule.closeTime,
    nowMs,
  });

  return {
    ...schedule,
    maintenanceMode: effective.effectiveMaintenanceMode,
    maintenanceMessage: effective.effectiveMaintenanceMessage,
    closedBySchedule: effective.closedBySchedule,
  };
}
