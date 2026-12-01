using FluentAssertions;
using MedNex_Backend.API.DTOs.TimeSlot;
using MedNex_Backend.API.Models.Entities;
using MedNex_Backend.API.Repositories.Interfaces;
using MedNex_Backend.API.Services.Implementations;
using Moq;

namespace MedNex_Backend.Tests
{
    public class TimeSlotServiceTests
    {
        private readonly Mock<ITimeSlotRepository> _slotRepo = new();
        private readonly Mock<IDoctorRepository> _doctorRepo = new();
        private readonly TimeSlotService _sut;

        public TimeSlotServiceTests()
        {
            _sut = new TimeSlotService(_slotRepo.Object, _doctorRepo.Object);
            _doctorRepo.Setup(r => r.GetDoctorWithUserAsync(1))
                .ReturnsAsync(new Doctor
                {
                    Id = 1,
                    User = new User { FirstName = "Asha", LastName = "Rao" }
                });
        }

        private static CreateTimeSlotDto Dto(int startHour, int endHour, int minutes) => new()
        {
            DoctorId = 1,
            Date = new DateTime(2027, 1, 15),
            StartTime = TimeSpan.FromHours(startHour),
            EndTime = TimeSpan.FromHours(endHour),
            DurationMinutes = minutes
        };

        [Fact]
        public async Task Create_ShouldSplitRangeIntoBackToBackSlots()
        {
            var slots = (await _sut.CreateTimeSlotsAsync(Dto(9, 11, 30))).ToList();

            slots.Should().HaveCount(4);
            slots.First().StartTime.Should().Be(TimeSpan.FromHours(9));
            slots.Last().EndTime.Should().Be(TimeSpan.FromHours(11));
            slots.Select(s => s.ReferenceId).Should().OnlyHaveUniqueItems();
        }

        [Fact]
        public async Task Create_ShouldDropLeftoverTime()
        {
            // 60 minutes fits only one 45-minute slot
            var slots = await _sut.CreateTimeSlotsAsync(Dto(9, 10, 45));

            slots.Should().ContainSingle()
                .Which.EndTime.Should().Be(new TimeSpan(9, 45, 0));
        }

        [Fact]
        public async Task Create_WhenRangeTooShort_ShouldThrow()
        {
            var act = async () => await _sut.CreateTimeSlotsAsync(Dto(9, 10, 90));

            await act.Should().ThrowAsync<InvalidOperationException>();
            _slotRepo.Verify(r => r.AddRangeAsync(It.IsAny<IEnumerable<TimeSlot>>()), Times.Never);
        }

        [Fact]
        public async Task Create_WhenDoctorNotFound_ShouldThrow()
        {
            var dto = Dto(9, 10, 30);
            dto.DoctorId = 99;

            var act = async () => await _sut.CreateTimeSlotsAsync(dto);

            await act.Should().ThrowAsync<KeyNotFoundException>();
        }
    }
}