using MedNex_Backend.API.Models.Entities;

namespace MedNex_Backend.API.Services.Interfaces
{
    public interface IUserPhotoService
    {
        Task<UserPhoto?> GetAsync(int userId);
        Task SaveAsync(int userId, byte[] data);
        Task<bool> DeleteAsync(int userId);
        Task<int> GetDoctorUserIdAsync(Guid doctorPublicId);
        Task<int> GetPatientUserIdAsync(Guid patientPublicId);
        Task<bool> DoctorHasPatientAsync(int doctorUserId, Guid patientPublicId);
    }
}
