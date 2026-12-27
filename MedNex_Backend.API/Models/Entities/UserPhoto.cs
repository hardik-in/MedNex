namespace MedNex_Backend.API.Models.Entities
{
    // Kept in its own table so that loading a user never loads the image bytes.
    public class UserPhoto
    {
        public int UserId { get; set; }
        public byte[] Data { get; set; } = Array.Empty<byte>();
        public string ContentType { get; set; } = string.Empty;
        public DateTime UpdatedAt { get; set; }
    }
}
