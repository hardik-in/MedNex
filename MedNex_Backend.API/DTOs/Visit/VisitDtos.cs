using System.ComponentModel.DataAnnotations;

namespace MedNex_Backend.API.DTOs.Visit
{
    public class SaveVisitRecordDto
    {
        [Required, MaxLength(500)]
        public string Diagnosis { get; set; } = string.Empty;

        [MaxLength(2000)] public string? Symptoms { get; set; }
        [MaxLength(2000)] public string? Treatment { get; set; }
        [MaxLength(3000)] public string? DoctorNotes { get; set; }
        [MaxLength(1000)] public string? LabTestResults { get; set; }
        [MaxLength(1000)] public string? Recommendations { get; set; }

        // Units match the seeded data and the PDF: °F, mmHg, bpm, kg, cm.
        [Range(85, 115)] public decimal? Temperature { get; set; }
        [Range(50, 300)] public int? BloodPressureSystolic { get; set; }
        [Range(30, 200)] public int? BloodPressureDiastolic { get; set; }
        [Range(20, 300)] public int? HeartRate { get; set; }
        [Range(0.5, 400)] public decimal? Weight { get; set; }
        [Range(30, 250)] public decimal? Height { get; set; }

        public DateTime? FollowUpDate { get; set; }
    }

    public class AddPrescriptionDto
    {
        [Required, MaxLength(200)] public string MedicationName { get; set; } = string.Empty;
        [Required, MaxLength(100)] public string Dosage { get; set; } = string.Empty;
        [Required, MaxLength(200)] public string Frequency { get; set; } = string.Empty;
        [Range(1, 365)] public int DurationDays { get; set; }
        [MaxLength(500)] public string? Instructions { get; set; }
        [MaxLength(1000)] public string? Notes { get; set; }
    }
}
