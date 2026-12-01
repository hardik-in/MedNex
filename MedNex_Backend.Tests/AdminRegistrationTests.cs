using FluentAssertions;
using MedNex_Backend.API.DTOs.Auth;
using MedNex_Backend.API.Models.Entities;
using MedNex_Backend.API.Models.Enums;
using MedNex_Backend.API.Repositories.Interfaces;
using MedNex_Backend.API.Services.Implementations;
using MedNex_Backend.API.Services.Interfaces;
using Microsoft.EntityFrameworkCore.Storage;
using Moq;

namespace MedNex_Backend.Tests
{
    public class AdminRegistrationTests
    {
        [Fact]
        public async Task Register_WhenAdminCodeCorrect_ShouldCreateAdmin()
        {
            var users = new Mock<IUserRepository>();
            var admins = new Mock<IAdminRepository>();

            users.Setup(r => r.AddAsync(It.IsAny<User>()))
                .ReturnsAsync(new User { Id = 1, Email = "a@test.com" });
            users.Setup(r => r.BeginTransactionAsync())
                .ReturnsAsync(new Mock<IDbContextTransaction>().Object);

            var sut = new AuthService(
                users.Object, admins.Object,
                new Mock<IPatientRepository>().Object,
                new Mock<IPasswordHasher>().Object,
                new Mock<ITokenService>().Object,
                new Mock<IRefreshTokenRepository>().Object);

            var previous = Environment.GetEnvironmentVariable("ADMIN_REGISTRATION_CODE");
            Environment.SetEnvironmentVariable("ADMIN_REGISTRATION_CODE", "TEST-CODE");
            try
            {
                var result = await sut.RegisterAsync(new RegisterRequestDto
                {
                    Email = "a@test.com",
                    Password = "Test@1234",
                    Role = UserRole.Admin,
                    AdminRegistrationCode = "TEST-CODE"
                });

                result.Success.Should().BeTrue();
                admins.Verify(r => r.AddAsync(It.IsAny<Admin>()), Times.Once);
            }
            finally
            {
                Environment.SetEnvironmentVariable("ADMIN_REGISTRATION_CODE", previous);
            }
        }
    }
}