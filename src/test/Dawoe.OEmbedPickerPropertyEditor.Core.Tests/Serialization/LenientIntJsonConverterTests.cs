using System.Text.Json;
using Dawoe.OEmbedPickerPropertyEditor.Core.Serialization;

namespace Dawoe.OEmbedPickerPropertyEditor.Core.Tests.Serialization;

[TestFixture]
public class LenientIntJsonConverterTests
{
    private static readonly JsonSerializerOptions Options = new() { Converters = { new LenientIntJsonConverter() } };

    [TestCase("560", 560)]
    [TestCase("\"560\"", 560)]
    [TestCase("560.5", 560)]
    [TestCase("\"560.5\"", 560)]
    [TestCase("99999999999", 0)]
    [TestCase("true", 0)]
    [TestCase("null", 0)]
    [TestCase("\"abc\"", 0)]
    [TestCase("\"\"", 0)]
    public void Read(string json, int expected) =>
        Assert.That(JsonSerializer.Deserialize<int>(json, Options), Is.EqualTo(expected));

    [Test]
    public void Write_Emits_Plain_Number() =>
        Assert.That(JsonSerializer.Serialize(560, Options), Is.EqualTo("560"));
}
