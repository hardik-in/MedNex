using MedNex_Backend.API.Data;
using MedNex_Backend.API.Models.Entities;
using MedNex_Backend.API.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace MedNex_Backend.API.Services.Implementations
{
    public class UserPhotoService : IUserPhotoService
    {
        public const int MaxBytes = 1024 * 1024; // 1 MB

        private readonly ApplicationDbContext _db;

        public UserPhotoService(ApplicationDbContext db) => _db = db;

        public Task<UserPhoto?> GetAsync(int userId) =>
            _db.UserPhotos.AsNoTracking().FirstOrDefaultAsync(p => p.UserId == userId);

        public async Task SaveAsync(int userId, byte[] data)
        {
            if (data.Length == 0 || data.Length > MaxBytes)
                throw new InvalidOperationException("Photo must be between 1 byte and 1 MB.");

            var contentType = DetectContentType(data)
                ?? throw new InvalidOperationException("Only JPG and PNG images are allowed.");

            var photo = await _db.UserPhotos.FirstOrDefaultAsync(p => p.UserId == userId);
            if (photo == null)
            {
                photo = new UserPhoto { UserId = userId };
                _db.UserPhotos.Add(photo);
            }

            photo.Data = data;
            photo.ContentType = contentType;
            photo.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();
        }

        public async Task<bool> DeleteAsync(int userId)
        {
            var photo = await _db.UserPhotos.FirstOrDefaultAsync(p => p.UserId == userId);
            if (photo == null) return false;

            _db.UserPhotos.Remove(photo);
            await _db.SaveChangesAsync();
            return true;
        }

        public async Task<int> GetDoctorUserIdAsync(Guid doctorPublicId) =>
            await _db.Doctors.Where(d => d.PublicId == doctorPublicId)
                .Select(d => (int?)d.UserId).FirstOrDefaultAsync()
            ?? throw new KeyNotFoundException("Doctor not found.");

        public async Task<int> GetPatientUserIdAsync(Guid patientPublicId) =>
            await _db.Patients.Where(p => p.PublicId == patientPublicId)
                .Select(p => (int?)p.UserId).FirstOrDefaultAsync()
            ?? throw new KeyNotFoundException("Patient not found.");

        public Task<bool> DoctorHasPatientAsync(int doctorUserId, Guid patientPublicId) =>
            _db.Appointments.AnyAsync(a =>
                _db.Doctors.Any(d => d.Id == a.DoctorId && d.UserId == doctorUserId) &&
                _db.Patients.Any(p => p.Id == a.PatientId && p.PublicId == patientPublicId));

        // Looks at the file's first bytes; the name and declared type can be faked.
        private static string? DetectContentType(byte[] data)
        {
            if (data.Length > 3 && data[0] == 0xFF && data[1] == 0xD8 && data[2] == 0xFF)
                return "image/jpeg";

            byte[] png = { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A };
            if (data.Length > png.Length && data.AsSpan(0, png.Length).SequenceEqual(png))
                return "image/png";

            return null;
        }
    }
}
