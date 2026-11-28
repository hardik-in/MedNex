using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace MedNex_Backend.API.DTOs.TimeSlot
{
    public class CreateTimeSlotDto
    {
        // FIX: Was `int DoctorId` — frontend sends the doctor's publicId (Guid),
        // never the internal int, per the three-layer ID system used everywhere else.
        // Controller resolves this to the internal int before calling the service.
        [Required]
        public Guid DoctorPublicId { get; set; }

        // Internal int, resolved server-side in the controller — NOT bound from the request body.
        [JsonIgnore]
        public int DoctorId { get; set; }

        [Required]
        public DateTime Date { get; set; }

        [Required]
        public TimeSpan StartTime { get; set; }

        [Required]
        public TimeSpan EndTime { get; set; }

        public int DurationMinutes { get; set; } = 30;
    }
}