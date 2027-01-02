using System.Security.Claims;
using MedNex_Backend.API.Data;
using MedNex_Backend.API.DTOs.Visit;
using MedNex_Backend.API.Models.Entities;
using MedNex_Backend.API.Models.Enums;
using MedNex_Backend.API.Utilities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace MedNex_Backend.API.Controllers
{
    // Clinical notes and prescriptions for one appointment. The doctor of that appointment
    // can read and write them. The patient can read their own, without the private notes. The patient and doctor are always taken
    // from the appointment, never from the request.
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class VisitsController : ControllerBase
    {
        private readonly ApplicationDbContext _db;

        public VisitsController(ApplicationDbContext db) => _db = db;

        private int CurrentUserId => int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);

        [HttpGet("{appointmentId:guid}")]
        [Authorize(Roles = "Doctor")]
        public async Task<IActionResult> Get(Guid appointmentId)
        {
            var appointment = await FindOwn(appointmentId);
            if (appointment == null) return NotOwn();

            var record = await _db.MedicalRecords.AsNoTracking()
                .FirstOrDefaultAsync(r => r.AppointmentId == appointment.Id);
            var prescriptions = await _db.Prescriptions.AsNoTracking()
                .Where(p => p.AppointmentId == appointment.Id)
                .OrderBy(p => p.PrescribedDate)
                .ToListAsync();

            return Ok(new
            {
                appointmentPublicId = appointment.PublicId,
                appointment.AppointmentDate,
                appointment.StartTime,
                appointment.Status,
                appointment.Reason,
                patientPublicId = appointment.Patient.PublicId,
                patientName = $"{appointment.Patient.User.FirstName} {appointment.Patient.User.LastName}",
                appointment.Patient.Allergies,
                canWrite = CanWrite(appointment),
                record = record == null ? null : ToResponse(record),
                prescriptions = prescriptions.Select(ToResponse),
            });
        }

        // Patient's own visit. Doctor notes and prescription notes are never included,
        // the same rule as the downloadable summary.
        [HttpGet("my/{appointmentId:guid}")]
        [Authorize(Roles = "Patient")]
        public async Task<IActionResult> GetMine(Guid appointmentId)
        {
            var appointment = await _db.Appointments.AsNoTracking()
                .Include(a => a.Patient).ThenInclude(p => p.User)
                .Include(a => a.Doctor).ThenInclude(d => d.User)
                .FirstOrDefaultAsync(a => a.PublicId == appointmentId && a.Patient.UserId == CurrentUserId);
            if (appointment == null) return NotOwn();

            var r = await _db.MedicalRecords.AsNoTracking()
                .FirstOrDefaultAsync(x => x.AppointmentId == appointment.Id);
            var prescriptions = await _db.Prescriptions.AsNoTracking()
                .Where(p => p.AppointmentId == appointment.Id)
                .OrderBy(p => p.PrescribedDate)
                .ToListAsync();

            return Ok(new
            {
                appointmentPublicId = appointment.PublicId,
                appointment.AppointmentDate,
                appointment.StartTime,
                appointment.Status,
                appointment.Reason,
                doctorName = $"Dr. {appointment.Doctor.User.FirstName} {appointment.Doctor.User.LastName}",
                record = r == null ? null : new
                {
                    r.Diagnosis, r.Symptoms, r.Treatment, r.LabTestResults, r.Recommendations,
                    r.Temperature, r.BloodPressureSystolic, r.BloodPressureDiastolic,
                    r.HeartRate, r.Weight, r.Height, r.FollowUpDate,
                },
                prescriptions = prescriptions.Select(p => new
                {
                    p.PublicId, p.MedicationName, p.Dosage, p.Frequency, p.DurationDays,
                    p.Instructions, p.PrescribedDate, p.IsActive,
                }),
            });
        }

        [HttpPut("{appointmentId:guid}/record")]
        [Authorize(Roles = "Doctor")]
        public async Task<IActionResult> SaveRecord(Guid appointmentId, [FromBody] SaveVisitRecordDto dto)
        {
            var appointment = await FindOwn(appointmentId);
            if (appointment == null) return NotOwn();
            if (!CanWrite(appointment)) return NotYet();

            // One record per appointment, including a soft-deleted one (unique index).
            var record = await _db.MedicalRecords.IgnoreQueryFilters()
                .FirstOrDefaultAsync(r => r.AppointmentId == appointment.Id);

            if (record == null)
            {
                record = new MedicalRecord
                {
                    PatientId = appointment.PatientId,
                    DoctorId = appointment.DoctorId,
                    AppointmentId = appointment.Id,
                    ReferenceId = await NextReference("MED",
                        _db.MedicalRecords.IgnoreQueryFilters().Select(r => r.ReferenceId)),
                };
                _db.MedicalRecords.Add(record);
            }

            record.IsDeleted = false;
            record.Diagnosis = dto.Diagnosis.Trim();
            // These columns do not allow NULL, so a cleared field is stored as "".
            record.Symptoms = dto.Symptoms?.Trim() ?? string.Empty;
            record.Treatment = dto.Treatment?.Trim() ?? string.Empty;
            record.DoctorNotes = dto.DoctorNotes?.Trim() ?? string.Empty;
            record.LabTestResults = dto.LabTestResults?.Trim() ?? string.Empty;
            record.Recommendations = dto.Recommendations?.Trim() ?? string.Empty;
            record.Temperature = dto.Temperature;
            record.BloodPressureSystolic = dto.BloodPressureSystolic;
            record.BloodPressureDiastolic = dto.BloodPressureDiastolic;
            record.HeartRate = dto.HeartRate;
            record.Weight = dto.Weight;
            record.Height = dto.Height;
            record.FollowUpDate = dto.FollowUpDate;

            await _db.SaveChangesAsync();
            return Ok(ToResponse(record));
        }

        [HttpPost("{appointmentId:guid}/prescriptions")]
        [Authorize(Roles = "Doctor")]
        public async Task<IActionResult> AddPrescription(Guid appointmentId, [FromBody] AddPrescriptionDto dto)
        {
            var appointment = await FindOwn(appointmentId);
            if (appointment == null) return NotOwn();
            if (!CanWrite(appointment)) return NotYet();

            var record = await _db.MedicalRecords
                .FirstOrDefaultAsync(r => r.AppointmentId == appointment.Id);
            var today = DateTime.UtcNow;

            var prescription = new Prescription
            {
                PatientId = appointment.PatientId,
                DoctorId = appointment.DoctorId,
                AppointmentId = appointment.Id,
                MedicalRecordId = record?.Id,
                MedicationName = dto.MedicationName.Trim(),
                Dosage = dto.Dosage.Trim(),
                Frequency = dto.Frequency.Trim(),
                DurationDays = dto.DurationDays,
                Instructions = dto.Instructions?.Trim() ?? string.Empty,
                Notes = dto.Notes?.Trim() ?? string.Empty,
                PrescribedDate = today,
                StartDate = today,
                EndDate = today.AddDays(dto.DurationDays),
                IsActive = true,
                ReferenceId = await NextReference("RX",
                    _db.Prescriptions.IgnoreQueryFilters().Select(p => p.ReferenceId)),
            };
            _db.Prescriptions.Add(prescription);

            await _db.SaveChangesAsync();
            return Ok(ToResponse(prescription));
        }

        // A prescription is never deleted: stopping it keeps the history.
        [HttpPatch("{appointmentId:guid}/prescriptions/{prescriptionId:guid}/stop")]
        [Authorize(Roles = "Doctor")]
        public async Task<IActionResult> StopPrescription(Guid appointmentId, Guid prescriptionId)
        {
            var appointment = await FindOwn(appointmentId);
            if (appointment == null) return NotOwn();

            var prescription = await _db.Prescriptions
                .FirstOrDefaultAsync(p => p.PublicId == prescriptionId && p.AppointmentId == appointment.Id);
            if (prescription == null) return NotFound(new { message = "Prescription not found." });

            prescription.IsActive = false;
            await _db.SaveChangesAsync();
            return Ok(ToResponse(prescription));
        }

        private Task<Appointment?> FindOwn(Guid publicId) =>
            _db.Appointments
                .Include(a => a.Patient).ThenInclude(p => p.User)
                .FirstOrDefaultAsync(a => a.PublicId == publicId && a.Doctor.UserId == CurrentUserId);

        private static bool CanWrite(Appointment a) =>
            a.Status is AppointmentStatus.Confirmed or AppointmentStatus.Completed;

        // Same answer for "not yours" and "does not exist", so IDs can't be probed.
        private IActionResult NotOwn() => NotFound(new { message = "Appointment not found." });

        private IActionResult NotYet() => BadRequest(new
        {
            message = "Notes can be added once the appointment is confirmed or completed."
        });

        private static async Task<string> NextReference(string prefix, IQueryable<string?> existing)
        {
            var year = DateTime.UtcNow.Year;
            var start = $"{prefix}-{year}-";
            var used = (await existing.Where(r => r != null && r.StartsWith(start)).ToListAsync()).ToHashSet();

            var number = used.Count + 1;
            while (used.Contains(ReferenceIdGenerator.Generate(prefix, year, number))) number++;
            return ReferenceIdGenerator.Generate(prefix, year, number);
        }

        private static object ToResponse(MedicalRecord r) => new
        {
            r.PublicId, r.Diagnosis, r.Symptoms, r.Treatment, r.DoctorNotes, r.LabTestResults,
            r.Recommendations, r.Temperature, r.BloodPressureSystolic, r.BloodPressureDiastolic,
            r.HeartRate, r.Weight, r.Height, r.FollowUpDate,
        };

        private static object ToResponse(Prescription p) => new
        {
            p.PublicId, p.MedicationName, p.Dosage, p.Frequency, p.DurationDays,
            p.Instructions, p.Notes, p.PrescribedDate, p.IsActive,
        };
    }
}
