using Dawoe.OEmbedPickerPropertyEditor.Core.Extensions;
using Dawoe.OEmbedPickerPropertyEditor.Core.Models;

namespace Dawoe.OEmbedPickerPropertyEditor.Core.Tests.Extensions;

[TestFixture]
public class OEmbedItemExtensionsTests
{
    [Test]
    public void Returns_Src_Of_Iframe() =>
        Assert.That(Item("<iframe src=\"https://player.example.test/one\"></iframe>").GetEmbedSrc(), Is.EqualTo("https://player.example.test/one"));

    [Test]
    public void Attributes_Before_And_After_Src() =>
        Assert.That(
            Item("<iframe width=\"560\" height=\"315\" src=\"https://player.example.test/one\" frameborder=\"0\" allowfullscreen></iframe>").GetEmbedSrc(),
            Is.EqualTo("https://player.example.test/one"));

    [Test]
    public void Single_Quoted_Src() =>
        Assert.That(Item("<iframe src='https://player.example.test/one'></iframe>").GetEmbedSrc(), Is.EqualTo("https://player.example.test/one"));

    [Test]
    public void Two_Iframes_Returns_First_Src() =>
        Assert.That(
            Item("<iframe src=\"https://player.example.test/one\"></iframe><iframe src=\"https://player.example.test/two\"></iframe>").GetEmbedSrc(),
            Is.EqualTo("https://player.example.test/one"));

    [Test]
    public void Src_On_Script_Before_Iframe_Is_Ignored() =>
        Assert.That(
            Item("<script src=\"a.js\"></script><iframe src=\"b\"></iframe>").GetEmbedSrc(),
            Is.EqualTo("b"));

    [Test]
    public void No_Iframe_Returns_Empty() =>
        Assert.That(Item("<div class=\"embed\">no iframe here</div>").GetEmbedSrc(), Is.Empty);

    [Test]
    public void Null_Item_Returns_Empty() =>
        Assert.That(((OEmbedItem)null!).GetEmbedSrc(), Is.Empty);

    [TestCase(null)]
    [TestCase("")]
    [TestCase("   ")]
    public void Empty_Preview_Returns_Empty(string? preview) =>
        Assert.That(Item(preview!).GetEmbedSrc(), Is.Empty);

    private static OEmbedItem Item(string preview) => new() { Preview = preview };
}
