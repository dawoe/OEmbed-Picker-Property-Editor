using Dawoe.OEmbedPickerPropertyEditor.Core.Models;

namespace Dawoe.OEmbedPickerPropertyEditor.Core.Tests.Models;

[TestFixture]
public class OEmbedItemTests
{
    private const string Preview = "<iframe src=\"https://player.example.test/one?a=1&b=2\"></iframe>";

    [Test]
    public void EmbedCode_Is_Preview_Unencoded() =>
        Assert.That(new OEmbedItem { Preview = Preview }.EmbedCode.ToString(), Is.EqualTo(Preview));

    [Test]
    public void ToString_Is_Preview() =>
        Assert.That(new OEmbedItem { Preview = Preview }.ToString(), Is.EqualTo(Preview));
}
