using System.Globalization;
using MedNex_Backend.API.Models.Entities;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace MedNex_Backend.API.Reports
{
    public static class PatientSummaryDocument
    {
        private const string Brand = "#2f7bc8";
        private const string Ink = "#1a2b4a";
        private const string Muted = "#5b6f8f";
        private const string Line = "#e1e8f0";

        static PatientSummaryDocument() => QuestPDF.Settings.License = LicenseType.Community;

        public static byte[] Create(
            Patient patient,
            byte[]? photo,
            IReadOnlyList<Appointment> appointments,
            IReadOnlyList<MedicalRecord> records,
            IReadOnlyList<Prescription> prescriptions,
            bool forPatient,
            bool ownVisitsOnly)
        {
            var user = patient.User;
            var printedAt = DateTime.UtcNow.AddMinutes(330); // India Standard Time

            return Document.Create(document => document.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(36);
                page.DefaultTextStyle(s => s.FontSize(10).FontColor(Ink));

                page.Header().BorderBottom(2).BorderColor(Brand).PaddingBottom(8).Row(row =>
                {
                    // With no photo uploaded, the header simply has no picture.
                    if (photo != null)
                        row.ConstantItem(64).PaddingRight(10).Height(54).Image(photo).FitArea();

                    row.RelativeItem().Column(c =>
                    {
                        c.Item().Text("MedNex").FontSize(20).Bold().FontColor(Brand);
                        c.Item().Text("Patient summary").FontColor(Muted);
                    });
                    row.RelativeItem().AlignRight().Column(c =>
                    {
                        c.Item().AlignRight().Text($"{user.FirstName} {user.LastName}").FontSize(13).Bold();
                        c.Item().AlignRight().Text(Or(patient.ReferenceId)).FontColor(Muted);
                    });
                });

                page.Content().PaddingVertical(14).Column(col =>
                {
                    col.Spacing(8);

                    Heading(col, "Patient details");
                    Fields(col,
                        ("Gender", Or(user.Gender?.ToString())),
                        ("Date of birth", Date(user.DateOfBirth)),
                        ("Blood group", Blood(patient.BloodGroup?.ToString())),
                        ("Phone", Or(user.PhoneNumber)),
                        ("Email", Or(user.Email)),
                        ("Address", Or(user.Address)),
                        ("Emergency contact", Or(patient.EmergencyContactName)),
                        ("Emergency phone", Or(patient.EmergencyContactPhone)));

                    Heading(col, "Allergies");
                    col.Item().Text(Or(patient.Allergies));

                    Heading(col, "Medical history");
                    col.Item().Text(Or(patient.MedicalHistory));

                    if (ownVisitsOnly)
                        col.Item().Text("The sections below include only visits with you.")
                            .Italic().FontColor(Muted);

                    Heading(col, "Prescriptions");
                    if (prescriptions.Count == 0) Empty(col, "No prescriptions recorded.");
                    else Table(col,
                        new[] { "Medicine", "How to take", "Duration", "Prescribed by" },
                        new[] { 3f, 4f, 2f, 2.5f },
                        prescriptions.Select(p => new[]
                        {
                            $"{p.MedicationName} {p.Dosage}".Trim(),
                            Join(p.Frequency, p.Instructions, forPatient ? null : p.Notes),
                            $"{p.DurationDays} days from {Date(p.StartDate ?? p.PrescribedDate)}"
                                + (p.IsActive ? "" : " (stopped)"),
                            DoctorName(p.Doctor)
                        }));

                    Heading(col, "Medical records");
                    if (records.Count == 0) Empty(col, "No medical records yet.");
                    foreach (var r in records)
                    {
                        col.Item().Border(1).BorderColor(Line).Padding(8).Column(c =>
                        {
                            c.Spacing(3);
                            c.Item().Text(r.Diagnosis).Bold();
                            c.Item().Text($"{Date(r.Appointment?.AppointmentDate ?? r.CreatedAt)} · {DoctorName(r.Doctor)}")
                                .FontColor(Muted);
                            Note(c, "Symptoms", r.Symptoms);
                            Note(c, "Treatment", r.Treatment);
                            Note(c, "Vitals", Vitals(r));
                            Note(c, "Lab results", r.LabTestResults);
                            Note(c, "Recommendations", r.Recommendations);
                            if (r.FollowUpDate != null) Note(c, "Follow-up", Date(r.FollowUpDate));
                            // Doctor notes are internal and never printed for the patient.
                            if (!forPatient) Note(c, "Doctor notes", r.DoctorNotes);
                        });
                    }

                    Heading(col, "Appointment history");
                    if (appointments.Count == 0) Empty(col, "No appointments yet.");
                    else Table(col,
                        new[] { "Date", "Time", "Doctor", "Reason", "Status" },
                        new[] { 2f, 1.3f, 2.5f, 3.5f, 1.7f },
                        appointments.Select(a => new[]
                        {
                            Date(a.AppointmentDate),
                            a.StartTime.ToString(@"hh\:mm"),
                            DoctorName(a.Doctor),
                            Or(a.Reason),
                            a.Status.ToString() == "NoShow" ? "No show" : a.Status.ToString()
                        }));
                });

                page.Footer().BorderTop(1).BorderColor(Line).PaddingTop(6).Row(row =>
                {
                    row.RelativeItem()
                        .Text($"Confidential medical information · Generated {printedAt.ToString("dd MMM yyyy, HH:mm", CultureInfo.InvariantCulture)} IST")
                        .FontSize(8).FontColor(Muted);
                    row.ConstantItem(70).AlignRight().Text(t =>
                    {
                        t.DefaultTextStyle(s => s.FontSize(8).FontColor(Muted));
                        t.Span("Page ");
                        t.CurrentPageNumber();
                        t.Span(" of ");
                        t.TotalPages();
                    });
                });
            })).GeneratePdf();
        }

        private static void Heading(ColumnDescriptor col, string title) =>
            col.Item().PaddingTop(8).EnsureSpace(60).Text(title).FontSize(12).Bold().FontColor(Brand);

        private static void Empty(ColumnDescriptor col, string text) =>
            col.Item().Text(text).FontColor(Muted);

        private static void Fields(ColumnDescriptor col, params (string Label, string Value)[] fields) =>
            col.Item().Table(table =>
            {
                table.ColumnsDefinition(c => { c.RelativeColumn(); c.RelativeColumn(); });
                foreach (var (label, value) in fields)
                {
                    table.Cell().PaddingBottom(6).PaddingRight(8).Column(c =>
                    {
                        c.Item().Text(label).FontSize(8).FontColor(Muted);
                        c.Item().Text(value);
                    });
                }
            });

        private static void Table(ColumnDescriptor col, string[] headers, float[] widths, IEnumerable<string[]> rows) =>
            col.Item().Table(table =>
            {
                table.ColumnsDefinition(c =>
                {
                    foreach (var width in widths) c.RelativeColumn(width);
                });

                table.Header(header =>
                {
                    foreach (var title in headers)
                        header.Cell().Background("#f0f4f8").Padding(4).Text(title).FontSize(8).Bold();
                });

                foreach (var row in rows)
                    foreach (var value in row)
                        table.Cell().BorderBottom(1).BorderColor(Line).Padding(4).Text(value).FontSize(9);
            });

        private static void Note(ColumnDescriptor col, string label, string? value)
        {
            if (string.IsNullOrWhiteSpace(value)) return;
            col.Item().Text(t =>
            {
                t.Span($"{label}: ").Bold();
                t.Span(value);
            });
        }

        private static string Vitals(MedicalRecord r)
        {
            var parts = new List<string>();
            if (r.BloodPressureSystolic != null && r.BloodPressureDiastolic != null)
                parts.Add($"BP {r.BloodPressureSystolic}/{r.BloodPressureDiastolic} mmHg");
            if (r.HeartRate != null) parts.Add($"heart rate {r.HeartRate} bpm");
            if (r.Temperature != null) parts.Add($"temperature {r.Temperature} °F");
            if (r.Weight != null) parts.Add($"weight {r.Weight} kg");
            if (r.Height != null) parts.Add($"height {r.Height} cm");
            return string.Join(", ", parts);
        }

        private static string Or(string? value) => string.IsNullOrWhiteSpace(value) ? "—" : value;

        private static string Join(params string?[] values) =>
            Or(string.Join(". ", values.Where(v => !string.IsNullOrWhiteSpace(v)).Select(v => v!.TrimEnd('.'))));

        private static string Date(DateTime? value) =>
            value?.ToString("dd MMM yyyy", CultureInfo.InvariantCulture) ?? "—";

        private static string DoctorName(Doctor? doctor) =>
            doctor?.User == null ? "—" : $"Dr. {doctor.User.FirstName} {doctor.User.LastName}";

        private static string Blood(string? value) =>
            value == null ? "—" : value.Replace("Positive", "+").Replace("Negative", "-");
    }
}
