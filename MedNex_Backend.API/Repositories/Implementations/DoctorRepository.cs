using MedNex_Backend.API.Data;
using MedNex_Backend.API.Models.Entities;
using MedNex_Backend.API.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace MedNex_Backend.API.Repositories.Implementations
{
    public class DoctorRepository : GenericRepository<Doctor>, IDoctorRepository
    {
        public DoctorRepository(ApplicationDbContext context) : base(context)
        {
        }

        // Includes soft-deleted doctors: the unique index covers them too.
        public async Task<bool> LicenseNumberExistsAsync(string licenseNumber)
        {
            return await _dbSet
                .IgnoreQueryFilters()
                .AnyAsync(d => d.LicenseNumber == licenseNumber);
        }

        public async Task<Doctor> GetByUserIdAsync(int userId)
        {
            return await _dbSet
                .Include(d => d.User)
                .Where(d => d.UserId == userId && !d.IsDeleted)
                .FirstOrDefaultAsync();
        }

        public async Task<Doctor> GetDoctorWithUserAsync(int doctorId)
        {
            return await _dbSet
                .Include(d => d.User)
                .Include(d => d.AssignedAdmin)
                    .ThenInclude(a => a.User)
                .Where(d => d.Id == doctorId && !d.IsDeleted)
                .FirstOrDefaultAsync();
        }

        public async Task<IEnumerable<Doctor>> GetDoctorsBySpecializationAsync(string specialization)
        {
            return await _dbSet
                .Include(d => d.User)
                .Where(d => d.Specialization.ToLower() == specialization.ToLower()
                         && !d.IsDeleted
                         && d.User.IsActive)
                .ToListAsync();
        }

        public async Task<IEnumerable<Doctor>> GetDoctorsByAdminAsync(int adminId)
        {
            return await _dbSet
                .Include(d => d.User)
                .Where(d => d.AssignedAdminId == adminId && !d.IsDeleted)
                .ToListAsync();
        }

        public async Task<IEnumerable<Doctor>> GetActiveDoctorsAsync()
        {
            return await _dbSet
                .Include(d => d.User)
                .Where(d => !d.IsDeleted && d.User.IsActive)
                .ToListAsync();
        }
        public async Task<Doctor> GetDoctorWithUserByPublicIdAsync(Guid publicId)
        {
            return await _context.Doctors
                .Include(d => d.User)
                .FirstOrDefaultAsync(d => d.PublicId == publicId);
        }
    }
}