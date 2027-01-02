using System.Security.Claims;
using MedNex_Backend.API.Data;
using MedNex_Backend.API.Models.Entities;
using MedNex_Backend.API.Reports;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace MedNex_Backend.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class ReportsController : ControllerBase
    {
        private readonly ApplicationDbContext _db;

        public ReportsController(ApplicationDbContext db) => _db = db;

        private int CurrentUserId => int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);

        // A patient can only ever get their own summary: no ID is accepted.
        [HttpGet("my-summary")]
        [Authorize(Roles = "Patient")]
        public async Task<IActionResult> MySummary()
        {
            var patient = await Patients().FirstOrDefaultAsync(p => p.UserId == CurrentUserId);
            if (patient == null) return NotFound(new { message = "Patient not found." });

            return await Build(patient, doctorId: null, forPatient: true);
        }

        // Admin: any patient, full history.
        // Doctor: only own patients, and only the visits, records and prescriptions with that doctor.
        [HttpGet("patient/{publicId}/summary")]
        [Authorize(Roles = "Admin,Doctor")]
        public async Task<IActionResult> PatientSummary(Guid publicId)
        {
            int? doctorId = null;

            if (User.IsInRole("Doctor"))
            {
                var doctor = await _db.Doctors.FirstOrDefaultAsync(d => d.UserId == CurrentUserId);
                if (doctor == null) return Forbid();
                doctorId = doctor.Id;

                var isOwnPatient = await _db.Appointments.AnyAsync(a =>
                    a.DoctorId == doctor.Id &&
                    _db.Patients.Any(p => p.Id == a.PatientId && p.PublicId == publicId));
                if (!isOwnPatient) return Forbid();
            }

            var patient = await Patients().FirstOrDefaultAsync(p => p.PublicId == publicId);
            if (patient == null) return NotFound(new { message = "Patient not found." });

            return await Build(patient, doctorId, forPatient: false);
        }

        private IQueryable<Patient> Patients() => _db.Patients.Include(p => p.User);

        private async Task<IActionResult> Build(Patient patient, int? doctorId, bool forPatient)
        {
            // Filters are ignored so that history keeps the names of doctors who have since
            // left. Deleted rows are therefore excluded by hand.
            var appointments = await _db.Appointments.IgnoreQueryFilters().AsNoTracking()
                .Include(a => a.Doctor).ThenInclude(d => d.User)
                .Where(a => !a.IsDeleted && a.PatientId == patient.Id
                            && (doctorId == null || a.DoctorId == doctorId))
                .OrderByDescending(a => a.AppointmentDate).ThenByDescending(a => a.StartTime)
                .ToListAsync();

            var records = await _db.MedicalRecords.IgnoreQueryFilters().AsNoTracking()
                .Include(r => r.Doctor).ThenInclude(d => d.User)
                .Include(r => r.Appointment)
                .Where(r => !r.IsDeleted && r.PatientId == patient.Id
                            && (doctorId == null || r.DoctorId == doctorId))
                .OrderByDescending(r => r.CreatedAt)
                .ToListAsync();

            var prescriptions = await _db.Prescriptions.IgnoreQueryFilters().AsNoTracking()
                .Include(p => p.Doctor).ThenInclude(d => d.User)
                .Where(p => !p.IsDeleted && p.PatientId == patient.Id
                            && (doctorId == null || p.DoctorId == doctorId))
                .OrderByDescending(p => p.PrescribedDate)
                .ToListAsync();

            var photo = await _db.UserPhotos.AsNoTracking()
                .Where(p => p.UserId == patient.UserId)
                .Select(p => p.Data)
                .FirstOrDefaultAsync();

            var pdf = PatientSummaryDocument.Create(
                patient, photo, appointments, records, prescriptions,
                forPatient, ownVisitsOnly: doctorId != null);

            Response.Headers.CacheControl = "private, no-store";
            return File(pdf, "application/pdf", $"MedNex-{patient.ReferenceId ?? "patient"}-summary.pdf");
        }
    }
}
