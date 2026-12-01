using FluentAssertions;
using MedNex_Backend.API.DTOs.Appointment;
using MedNex_Backend.API.Models.Entities;
using MedNex_Backend.API.Models.Enums;
using MedNex_Backend.API.Repositories.Interfaces;
using MedNex_Backend.API.Services.Implementations;
using Moq;

namespace MedNex_Backend.Tests
{
    public class BookingSuccessTests
    {
        [Fact]
        public async Task Create_WhenValid_ShouldCreatePendingAppointmentAndBookSlot()
        {
            var appointments = new Mock<IAppointmentRepository>();
            var slots = new Mock<ITimeSlotRepository>();
            var patients = new Mock<IPatientRepository>();
            var doctors = new Mock<IDoctorRepository>();

            var patient = new Patient { Id = 1, User = new User { FirstName = "Ravi", LastName = "K" } };
            var doctor = new Doctor { Id = 2, User = new User { FirstName = "Asha", LastName = "Rao" } };
            var slot = new TimeSlot { Id = 3, Status = SlotStatus.Available };

            patients.Setup(r => r.GetByIdAsync(1)).ReturnsAsync(patient);
            doctors.Setup(r => r.GetByIdAsync(2)).ReturnsAsync(doctor);
            slots.Setup(r => r.GetByIdAsync(3)).ReturnsAsync(slot);

            Appointment saved = null!;
            appointments.Setup(r => r.AddAsync(It.IsAny<Appointment>()))
                .ReturnsAsync((Appointment a) =>
                {
                    a.Id = 10;
                    a.Patient = patient;
                    a.Doctor = doctor;
                    a.TimeSlot = slot;
                    saved = a;
                    return a;
                });
            appointments.Setup(r => r.GetAppointmentWithDetailsAsync(10))
                .ReturnsAsync(() => saved);

            var sut = new AppointmentService(
                appointments.Object, slots.Object, patients.Object, doctors.Object);

            var result = await sut.CreateAppointmentAsync(new CreateAppointmentDto
            {
                PatientId = 1,
                DoctorId = 2,
                TimeSlotId = 3,
                AppointmentDate = DateTime.Today.AddDays(1),
                Reason = "Checkup"
            });

            result.Status.Should().Be(AppointmentStatus.Pending);
            slot.Status.Should().Be(SlotStatus.Booked);
            slots.Verify(r => r.UpdateAsync(slot), Times.Once);
        }
    }
}