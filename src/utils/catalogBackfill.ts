import type {
  BackfillFailureOutcome,
  BackfillRecordOutcome,
  CatalogBackfillReport,
} from '../types';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isValidRecordOutcomeList(value: unknown): value is BackfillRecordOutcome[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        isPlainObject(item) &&
        typeof item.collection === 'string' &&
        typeof item.id === 'string' &&
        (item.reason === undefined || typeof item.reason === 'string')
    )
  );
}

function isValidFailureOutcomeList(value: unknown): value is BackfillFailureOutcome[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        isPlainObject(item) &&
        typeof item.collection === 'string' &&
        typeof item.id === 'string' &&
        (item.status === undefined || item.status === null || typeof item.status === 'number') &&
        typeof item.error === 'string'
    )
  );
}

/**
 * Strictly validates and normalizes the backend POST /api/settings/backfill payload.
 * Throws on missing, undefined, non-object, or incomplete responses so malformed
 * responses are never misclassified as success.
 */
export function parseCatalogBackfillResponse(
  payload: unknown,
  httpStatus = 200
): CatalogBackfillReport {
  if (!isPlainObject(payload)) {
    throw new Error('Malformed catalog backfill response: expected a structured JSON object.');
  }

  if (typeof payload.success !== 'boolean') {
    throw new Error('Malformed catalog backfill response: missing boolean "success" status.');
  }

  if (
    !isValidRecordOutcomeList(payload.created) ||
    !isValidRecordOutcomeList(payload.skipped) ||
    !isValidFailureOutcomeList(payload.failed)
  ) {
    throw new Error(
      'Malformed catalog backfill response: missing structured created, skipped, or failed outcome lists.'
    );
  }

  if (
    !isStringArray(payload.createdIds) ||
    !isStringArray(payload.skippedIds) ||
    !isStringArray(payload.failedIds)
  ) {
    throw new Error(
      'Malformed catalog backfill response: missing createdIds, skippedIds, or failedIds arrays.'
    );
  }

  const numericKeys = ['totalAttempted', 'totalCreated', 'totalSkipped', 'totalFailed'] as const;
  for (const key of numericKeys) {
    const val = payload[key];
    if (typeof val !== 'number' || !Number.isInteger(val) || val < 0) {
      throw new Error(`Malformed catalog backfill response: invalid "${key}" count.`);
    }
  }

  const totalAttempted = payload.totalAttempted as number;
  const totalCreated = payload.totalCreated as number;
  const totalSkipped = payload.totalSkipped as number;
  const totalFailed = payload.totalFailed as number;

  if (
    totalCreated !== payload.created.length ||
    totalSkipped !== payload.skipped.length ||
    totalFailed !== payload.failed.length ||
    totalAttempted !== totalCreated + totalSkipped + totalFailed
  ) {
    throw new Error('Malformed catalog backfill response: outcome totals do not match item lists.');
  }

  const errorSummaryRaw = payload.errorSummary;
  if (errorSummaryRaw !== undefined && errorSummaryRaw !== null && typeof errorSummaryRaw !== 'string') {
    throw new Error('Malformed catalog backfill response: invalid errorSummary format.');
  }

  // Never allow a partial or failed HTTP status to be reported as success.
  const hasFailures = totalFailed > 0 || payload.failed.length > 0 || httpStatus === 207 || httpStatus >= 400;
  const effectiveSuccess = hasFailures ? false : payload.success;

  const fallbackErrorSummary = hasFailures
    ? `${totalFailed} catalog document(s) failed during backfill.`
    : null;

  return {
    success: effectiveSuccess,
    httpStatus,
    created: payload.created.map((item) => ({ ...item })),
    skipped: payload.skipped.map((item) => ({ ...item })),
    failed: payload.failed.map((item) => ({ ...item })),
    createdIds: [...payload.createdIds],
    skippedIds: [...payload.skippedIds],
    failedIds: [...payload.failedIds],
    totalAttempted,
    totalCreated,
    totalSkipped,
    totalFailed,
    errorSummary:
      typeof errorSummaryRaw === 'string' && errorSummaryRaw.trim() !== ''
        ? errorSummaryRaw
        : fallbackErrorSummary,
    createdMissingDocs: totalCreated,
  };
}

export type BackfillUiTone = 'idle' | 'success' | 'partial_failure' | 'error';

export interface BackfillUiPresentation {
  tone: BackfillUiTone;
  title: string;
  summary: string;
}

export function classifyBackfillPresentation(
  report: CatalogBackfillReport | null,
  requestError: string | null
): BackfillUiPresentation {
  if (requestError) {
    return {
      tone: 'error',
      title: 'Backfill Request Failed',
      summary: requestError,
    };
  }

  if (!report) {
    return {
      tone: 'idle',
      title: '',
      summary: '',
    };
  }

  if (report.success && report.totalFailed === 0 && report.failed.length === 0) {
    return {
      tone: 'success',
      title: 'Backfill Completed Safely',
      summary: `Attempted ${report.totalAttempted} catalog record(s): ${report.totalCreated} created, ${report.totalSkipped} already existing (preserved), 0 failed.`,
    };
  }

  if (report.totalCreated > 0 || report.totalSkipped > 0) {
    return {
      tone: 'partial_failure',
      title: 'Partial Backfill Failure — Attention Required',
      summary:
        report.errorSummary ||
        `${report.totalFailed} of ${report.totalAttempted} catalog record(s) failed while ${report.totalCreated} were created and ${report.totalSkipped} were skipped.`,
    };
  }

  return {
    tone: 'error',
    title: 'Backfill Failed',
    summary:
      report.errorSummary ||
      `All ${report.totalFailed || report.totalAttempted} attempted catalog write(s) failed.`,
  };
}
