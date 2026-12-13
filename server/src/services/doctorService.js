const prisma = require('../db');
const { notFound } = require('../lib/httpError');
const { fromDbDate } = require('../lib/dates');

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

/** Reading totals and latest reading date per patient, in one grouped query. */
async function activityFor(patientIds) {
  if (!patientIds.length) return {};
  const rows = await prisma.reading.groupBy({
    by: ['userId'],
    where: { userId: { in: patientIds } },
    _count: { _all: true },
    _max: { readingDate: true },
  });
  return Object.fromEntries(
    rows.map((r) => [r.userId, { totalReadings: r._count._all, lastReadingDate: fromDbDate(r._max.readingDate) }]),
  );
}

const toPatientDto = (link, activity = {}) => ({
  id: link.patient.id,
  name: link.patient.name,
  email: link.patient.email,
  assignedAt: link.assignedAt,
  totalReadings: activity.totalReadings ?? 0,
  lastReadingDate: activity.lastReadingDate ?? null,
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
