using System.Security.Claims;
using MedNex_Backend.API.Services.Implementations;
using MedNex_Backend.API.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MedNex_Backend.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class PhotosController : ControllerBase
    {
        private readonly IUserPhotoService _photos;

        public PhotosController(IUserPhotoService photos) => _photos = photos;

        private int CurrentUserId => int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);

        // ── Own photo (every role) ────────────────────────────────────────
        [HttpGet("me")]
        public Task<IActionResult> GetMine() => Send(CurrentUserId);

        [HttpPut("me")]
        [RequestSizeLimit(UserPhotoService.MaxBytes + 100_000)]
        public Task<IActionResult> UploadMine(IFormFile file) => Save(CurrentUserId, file);

        [HttpDelete("me")]
        public Task<IActionResult> DeleteMine() => Remove(CurrentUserId);

        // ── Doctor photos: any logged-in user can view, admin can change ──
        [HttpGet("doctor/{publicId}")]
        public Task<IActionResult> GetDoctor(Guid publicId) =>
            ForUser(() => _photos.GetDoctorUserIdAsync(publicId), Send);

        [HttpPut("doctor/{publicId}")]
        [Authorize(Roles = "Admin")]
        [RequestSizeLimit(UserPhotoService.MaxBytes + 100_000)]
        public Task<IActionResult> UploadDoctor(Guid publicId, IFormFile file) =>
            ForUser(() => _photos.GetDoctorUserIdAsync(publicId), id => Save(id, file));

        [HttpDelete("doctor/{publicId}")]
        [Authorize(Roles = "Admin")]
        public Task<IActionResult> DeleteDoctor(Guid publicId) =>
            ForUser(() => _photos.GetDoctorUserIdAsync(publicId), Remove);

        // ── Patient photos: admin, or a doctor who has an appointment ─────
        [HttpGet("patient/{publicId}")]
        [Authorize(Roles = "Admin,Doctor")]
        public async Task<IActionResult> GetPatient(Guid publicId)
        {
            if (User.IsInRole("Doctor") &&
                !await _photos.DoctorHasPatientAsync(CurrentUserId, publicId))
                return Forbid();

            return await ForUser(() => _photos.GetPatientUserIdAsync(publicId), Send);
        }

        [HttpPut("patient/{publicId}")]
        [Authorize(Roles = "Admin")]
        [RequestSizeLimit(UserPhotoService.MaxBytes + 100_000)]
        public Task<IActionResult> UploadPatient(Guid publicId, IFormFile file) =>
            ForUser(() => _photos.GetPatientUserIdAsync(publicId), id => Save(id, file));

        [HttpDelete("patient/{publicId}")]
        [Authorize(Roles = "Admin")]
        public Task<IActionResult> DeletePatient(Guid publicId) =>
            ForUser(() => _photos.GetPatientUserIdAsync(publicId), Remove);

        // ── Helpers ───────────────────────────────────────────────────────
        private async Task<IActionResult> ForUser(
            Func<Task<int>> findUserId, Func<int, Task<IActionResult>> action)
        {
            try
            {
                return await action(await findUserId());
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
        }

        private async Task<IActionResult> Send(int userId)
        {
            var photo = await _photos.GetAsync(userId);
            if (photo == null) return NotFound(new { message = "No photo uploaded." });

            Response.Headers.CacheControl = "private, no-store";
            Response.Headers.XContentTypeOptions = "nosniff";
            return File(photo.Data, photo.ContentType);
        }

        private async Task<IActionResult> Save(int userId, IFormFile file)
        {
            if (file.Length > UserPhotoService.MaxBytes)
                return BadRequest(new { message = "Photo must be 1 MB or smaller." });

            using var stream = new MemoryStream();
            await file.CopyToAsync(stream);

            try
            {
                await _photos.SaveAsync(userId, stream.ToArray());
                return NoContent();
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        private async Task<IActionResult> Remove(int userId) =>
            await _photos.DeleteAsync(userId)
                ? NoContent()
                : NotFound(new { message = "No photo uploaded." });
    }
}
