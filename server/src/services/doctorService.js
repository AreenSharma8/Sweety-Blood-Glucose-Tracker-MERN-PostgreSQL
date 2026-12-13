const prisma = require('../db');
const { notFound } = require('../lib/httpError');
const { fromDbDate, todayIso, addDays, toDbDate } = require('../lib/dates');

const RECENT_DAYS = 30;
const roundTo1 = (n) => Math.round(n * 10) / 10;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Throws 404 unless `patientId` is assigned to `doctorId`. Unassigned and unknown
 * patients look the same, so a doctor cannot probe for other users.
 */
async function assertAssigned(doctorId, patientId) {
  if (!UUID_RE.test(String(patientId))) throw notFound('Patient');
  const link = await prisma.doctorPatient.findUnique({
    where: { doctorId_patientId: { doctorId, patientId } },
    include: { patient: { select: { id: true, name: true, email: true } } },
  });
  if (!link) throw notFound('Patient');
  return link;
}

const windowAverages = (patientIds, from, to) =>
  prisma.reading.groupBy({
    by: ['userId'],
    where: { userId: { in: patientIds }, readingDate: { gte: toDbDate(from), lte: toDbDate(to) } },
    _count: { _all: true },
    _sum: { valueMgDl: true },
  });

/**
 * Per patient: all-time total and latest reading date, plus the last 30 days'
 * average, logging rate and change against the 30 days before. Three grouped queries.
 */
async function activityFor(patientIds) {
  if (!patientIds.length) return {};
  const today = todayIso();
  const from = addDays(today, -(RECENT_DAYS - 1));
  const [totals, recent, previous] = await Promise.all([
    prisma.reading.groupBy({
      by: ['userId'],
      where: { userId: { in: patientIds } },
      _count: { _all: true },
      _max: { readingDate: true },
    }),
    windowAverages(patientIds, from, today),
    windowAverages(patientIds, addDays(from, -RECENT_DAYS), addDays(from, -1)),
  ]);
  const avg = (rows) => Object.fromEntries(rows.map((r) => [r.userId, r]));
  const recentBy = avg(recent);
  const previousBy = avg(previous);

  return Object.fromEntries(
    totals.map((r) => {
      const cur = recentBy[r.userId];
      const prev = previousBy[r.userId];
      const recentAverage = cur ? roundTo1(cur._sum.valueMgDl / cur._count._all) : null;
      const previousAverage = prev ? roundTo1(prev._sum.valueMgDl / prev._count._all) : null;
      return [
        r.userId,
        {
          totalReadings: r._count._all,
          lastReadingDate: fromDbDate(r._max.readingDate),
          recent: {
            days: RECENT_DAYS,
            readings: cur?._count._all ?? 0,
            average: recentAverage,
            loggedPercent: Math.round(((cur?._count._all ?? 0) / (RECENT_DAYS * 4)) * 100),
            change: recentAverage != null && previousAverage != null ? roundTo1(recentAverage - previousAverage) : null,
          },
        },
      ];
    }),
  );
}

const toPatientDto = (link, activity = {}) => ({
  id: link.patient.id,
  name: link.patient.name,
  email: link.patient.email,
  assignedAt: link.assignedAt,
  totalReadings: activity.totalReadings ?? 0,
  lastReadingDate: activity.lastReadingDate ?? null,
  recent: activity.recent ?? { days: RECENT_DAYS, readings: 0, average: null, loggedPercent: 0, change: null },
});

async function listPatients(doctorId) {
  const links = await prisma.doctorPatient.findMany({
    where: { doctorId },
    include: { patient: { select: { id: true, name: true, email: true } } },
    orderBy: { patient: { name: 'asc' } },
  });
  const activity = await activityFor(links.map((l) => l.patientId));
  return links.map((l) => toPatientDto(l, activity[l.patientId]));
}

async function getPatient(doctorId, patientId) {
  const link = await assertAssigned(doctorId, patientId);
  const activity = await activityFor([patientId]);
  return toPatientDto(link, activity[patientId]);
}

module.exports = { assertAssigned, listPatients, getPatient };
