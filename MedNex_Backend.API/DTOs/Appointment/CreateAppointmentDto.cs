using System.ComponentModel.DataAnnotations;

namespace MedNex_Backend.API.DTOs.Appointment
{
    public class CreateAppointmentDto
    {
        [Required]
        public int PatientId { get; set; }

        [Required]
        public Guid DoctorPublicId { get; set; }

        [Required]
        public Guid TimeSlotPublicId { get; set; }

        // Resolved server-side from the public IDs above
        [System.Text.Json.Serialization.JsonIgnore]
        public int DoctorId { get; set; }

        [System.Text.Json.Serialization.JsonIgnore]
        public int TimeSlotId { get; set; }

        [Required]
        public DateTime AppointmentDate { get; set; }

        [MaxLength(500)]
        public string? Reason { get; set; }

        [MaxLength(1000)]
        public string? Notes { get; set; }
    }
}