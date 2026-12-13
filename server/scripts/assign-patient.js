/**
 * Manage doctor -> patient assignments (doctor accounts are not self-service).
 *
 *   npm run doctor:assign -- <doctor-email> <patient-email>             assign
 *   npm run doctor:assign -- <doctor-email> <patient-email> --remove    unassign
 *   npm run doctor:assign -- <doctor-email> <patient-email> --promote   make the first account a doctor, then assign
 *
 * Both accounts must already exist (register them in the app first).
 */
const prisma = require('../src/db');
const { connectCache, disconnectCache, invalidateAssignment, invalidateRole } = require('../src/lib/cache');

async function main() {
  await connectCache(); // only when REDIS_URL is set
  const args = process.argv.slice(2);
  const flags = new Set(args.filter((a) => a.startsWith('--')));
  const [doctorEmail, patientEmail] = args.filter((a) => !a.startsWith('--')).map((e) => e.trim().toLowerCase());
  if (!doctorEmail || !patientEmail) {
    throw new Error('Usage: npm run doctor:assign -- <doctor-email> <patient-email> [--remove | --promote]');
  }

  let doctor = await prisma.user.findUnique({ where: { email: doctorEmail } });
  const patient = await prisma.user.findUnique({ where: { email: patientEmail } });
  if (!doctor) throw new Error(`No account for ${doctorEmail}`);
  if (!patient) throw new Error(`No account for ${patientEmail}`);
  if (doctor.id === patient.id) throw new Error('A doctor cannot be assigned to themselves.');
  if (patient.role !== 'PATIENT') throw new Error(`${patientEmail} is not a patient account.`);

  if (doctor.role !== 'DOCTOR') {
    if (!flags.has('--promote')) throw new Error(`${doctorEmail} is not a doctor. Add --promote to make it one.`);
    doctor = await prisma.user.update({ where: { id: doctor.id }, data: { role: 'DOCTOR' } });
    await prisma.reading.deleteMany({ where: { userId: doctor.id } }); // doctors do not keep readings
    await invalidateRole(doctor.id);
    console.log(`${doctorEmail} is now a doctor.`);
  }

  const key = { doctorId_patientId: { doctorId: doctor.id, patientId: patient.id } };
  if (flags.has('--remove')) {
    await prisma.doctorPatient.deleteMany({ where: { doctorId: doctor.id, patientId: patient.id } });
    console.log(`Removed ${patientEmail} from ${doctorEmail}.`);
  } else {
    await prisma.doctorPatient.upsert({ where: key, update: {}, create: { doctorId: doctor.id, patientId: patient.id } });
    console.log(`Assigned ${patientEmail} to ${doctorEmail}.`);
  }
  await invalidateAssignment(doctor.id, patient.id); // cached patient list and doctor ids changed
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectCache();
    await prisma.$disconnect();
  });
