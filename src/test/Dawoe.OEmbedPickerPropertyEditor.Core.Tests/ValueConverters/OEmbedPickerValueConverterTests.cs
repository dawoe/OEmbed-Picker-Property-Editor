using System.Text.Json;
using Dawoe.OEmbedPickerPropertyEditor.Core.Configuration;
using Dawoe.OEmbedPickerPropertyEditor.Core.Models;
using Dawoe.OEmbedPickerPropertyEditor.Core.ValueConverters;
using Microsoft.Extensions.Logging;
using Moq;
using Umbraco.Cms.Core.Models.PublishedContent;
using Umbraco.Cms.Core.PropertyEditors;
using Umbraco.Cms.Infrastructure.Serialization;

namespace Dawoe.OEmbedPickerPropertyEditor.Core.Tests.ValueConverters;

[TestFixture]
public class OEmbedPickerValueConverterTests
{
    private const string EditorAlias = "Dawoe.OEmbedPickerPropertyEditor";

    private Mock<ILogger<OEmbedPickerValueConverter>> _logger = null!;
    private OEmbedPickerValueConverter _converter = null!;

    [SetUp]
    public void SetUp()
    {
        _logger = new Mock<ILogger<OEmbedPickerValueConverter>>();
        _converter = new OEmbedPickerValueConverter(
            new SystemTextJsonSerializer(new DefaultJsonSerializerEncoderFactory()),
            _logger.Object);
    }

    [Test]
    public void IsConverter_True_For_Editor_Alias_Only()
    {
        Assert.Multiple(() =>
        {
            Assert.That(_converter.IsConverter(CreatePropertyType(false)), Is.True);
            Assert.That(_converter.IsConverter(CreatePropertyType(false, "Umbraco.TextBox")), Is.False);
        });
    }

    [Test]
    public void PropertyValueType_Single_Is_OEmbedItem() =>
        Assert.That(_converter.GetPropertyValueType(CreatePropertyType(false)), Is.EqualTo(typeof(OEmbedItem)));

    [Test]
    public void PropertyValueType_Multiple_Is_Enumerable() =>
        Assert.That(_converter.GetPropertyValueType(CreatePropertyType(true)), Is.EqualTo(typeof(IEnumerable<OEmbedItem>)));

    [Test]
    public void PropertyValueType_Unknown_Configuration_Is_Single() =>
        Assert.That(_converter.GetPropertyValueType(CreatePropertyType(false, configuration: new object())), Is.EqualTo(typeof(OEmbedItem)));

    [Test]
    public void DeliveryApiPropertyValueType_Single_Is_OEmbedItemApi() =>
        Assert.That(_converter.GetDeliveryApiPropertyValueType(CreatePropertyType(false)), Is.EqualTo(typeof(OEmbedItemApi)));

    [Test]
    public void DeliveryApiPropertyValueType_Multiple_Is_Enumerable() =>
        Assert.That(_converter.GetDeliveryApiPropertyValueType(CreatePropertyType(true)), Is.EqualTo(typeof(IEnumerable<OEmbedItemApi>)));

    [Test]
    public void DeliveryApiPropertyValueType_Unknown_Configuration_Is_Single() =>
        Assert.That(_converter.GetDeliveryApiPropertyValueType(CreatePropertyType(false, configuration: new object())), Is.EqualTo(typeof(OEmbedItemApi)));

    [TestCase(null)]
    [TestCase("")]
    [TestCase("  ")]
    [TestCase("[]")]
    [TestCase(" [ ] ")]
    public void IsValue_Source_False_For_Null_Empty_Whitespace_And_EmptyArray(string? source) =>
        Assert.That(_converter.IsValue(source!, PropertyValueLevel.Source), Is.False);

    // Non-empty text may still be unreadable, so Source and Inter do not decide: Umbraco converts the value and asks
    // again at Object level, where corrupt data is null or an empty list.
    [TestCase("[{\"url\":\"https://videos.example.test/one\"}]")]
    [TestCase("[{")]
    [TestCase("hello")]
    public void IsValue_Source_And_Inter_Defer_Non_Empty_Text(string text)
    {
        Assert.Multiple(() =>
        {
            Assert.That(_converter.IsValue(text, PropertyValueLevel.Source), Is.Null);
            Assert.That(_converter.IsValue(text, PropertyValueLevel.Inter), Is.Null);
        });
    }

    [Test]
    public void IsValue_Object_False_For_Null_And_Empty_Enumerable()
    {
        Assert.Multiple(() =>
        {
            Assert.That(_converter.IsValue(null!, PropertyValueLevel.Object), Is.False);
            Assert.That(_converter.IsValue(Enumerable.Empty<OEmbedItem>(), PropertyValueLevel.Object), Is.False);
        });
    }

    [Test]
    public void IsValue_Object_True_For_Item() =>
        Assert.That(_converter.IsValue(new OEmbedItem { Url = "https://videos.example.test/one" }, PropertyValueLevel.Object), Is.True);

    [Test]
    public void Single_Returns_Item_With_All_Fields()
    {
        var result = ConvertToObject(false, "[" + Item("one") + "]");

        Assert.That(result, Is.TypeOf<OEmbedItem>());
        var item = (OEmbedItem)result!;
        Assert.Multiple(() =>
        {
            Assert.That(item.Url, Is.EqualTo("https://videos.example.test/one"));
            Assert.That(item.Width, Is.EqualTo(560));
            Assert.That(item.Height, Is.EqualTo(315));
            Assert.That(item.Preview, Is.EqualTo("<iframe srcdoc=\"one\" src=\"https://player.example.test/one\"></iframe>"));
        });
    }

    [Test]
    public void Multiple_Returns_All_Items_In_Order()
    {
        var result = ConvertToObject(true, "[" + Item("one") + "," + Item("two") + "," + Item("three") + "]");

        Assert.That(result, Is.InstanceOf<IEnumerable<OEmbedItem>>());
        Assert.That(((IEnumerable<OEmbedItem>)result!).Select(x => x.Url), Is.EqualTo(new[]
        {
            "https://videos.example.test/one",
            "https://videos.example.test/two",
            "https://videos.example.test/three",
        }));
    }

    [TestCase(null)]
    [TestCase("")]
    [TestCase("[]")]
    public void Empty_Single_Is_Null(string? source) =>
        Assert.That(ConvertToObject(false, source), Is.Null);

    [TestCase(null)]
    [TestCase("")]
    [TestCase("[]")]
    public void Empty_Multiple_Is_Empty_Enumerable(string? source)
    {
        var result = ConvertToObject(true, source);

        Assert.That(result, Is.InstanceOf<IEnumerable<OEmbedItem>>());
        Assert.That((IEnumerable<OEmbedItem>)result!, Is.Empty);
    }

    [Test]
    public void Invalid_Json_Single_Is_Null_And_Logs_Warning()
    {
        var result = ConvertToObject(false, "[{");

        Assert.That(result, Is.Null);
        _logger.Verify(
            x => x.Log(
                LogLevel.Warning,
                It.IsAny<EventId>(),
                It.Is<It.IsAnyType>((state, _) => state != null && state.ToString()!.Contains("embed")),
                It.IsAny<Exception?>(),
                It.IsAny<Func<It.IsAnyType, Exception?, string>>()),
            Times.Once);
    }

    [Test]
    public void Non_Json_Text_Is_No_Value()
    {
        Assert.Multiple(() =>
        {
            Assert.That(ConvertToObject(false, "hello"), Is.Null);
            Assert.That((IEnumerable<OEmbedItem>)ConvertToObject(true, "hello")!, Is.Empty);
        });
    }

    [Test]
    public void Null_Width_Reads_As_Zero()
    {
        var json = "[{\"url\":\"https://videos.example.test/one\",\"width\":null,\"height\":null,\"preview\":\"<iframe></iframe>\"}]";

        var result = ConvertToObject(false, json);

        Assert.That(result, Is.TypeOf<OEmbedItem>());
        var item = (OEmbedItem)result!;
        Assert.Multiple(() =>
        {
            Assert.That(item.Width, Is.EqualTo(0));
            Assert.That(item.Height, Is.EqualTo(0));
        });
    }

    [Test]
    public void Width_As_String_Is_Read()
    {
        var json = "[{\"url\":\"https://videos.example.test/one\",\"width\":\"560\",\"height\":\"315\",\"preview\":\"<iframe></iframe>\"}]";

        var item = (OEmbedItem)ConvertToObject(false, json)!;

        Assert.Multiple(() =>
        {
            Assert.That(item.Width, Is.EqualTo(560));
            Assert.That(item.Height, Is.EqualTo(315));
        });
    }

    [Test]
    public void Single_DataType_With_Several_Items_Returns_First()
    {
        var result = ConvertToObject(false, "[" + Item("one") + "," + Item("two") + "]");

        Assert.That(((OEmbedItem)result!).Url, Is.EqualTo("https://videos.example.test/one"));
    }

    [Test]
    public void Multiple_DataType_With_One_Object_Returns_List()
    {
        var result = ConvertToObject(true, "[" + Item("one") + "]");

        Assert.That(((IEnumerable<OEmbedItem>)result!).Count(), Is.EqualTo(1));
    }

    [Test]
    public void DeliveryApi_Item_Serializes_EmbedCode()
    {
        var propertyType = CreatePropertyType(false);
        var inter = _converter.ConvertSourceToIntermediate(Mock.Of<IPublishedElement>(), propertyType, "[" + Item("one") + "]", false);

        var apiObject = _converter.ConvertIntermediateToDeliveryApiObject(
            Mock.Of<IPublishedElement>(), propertyType, PropertyCacheLevel.Element, inter!, false, false);

        var json = JsonSerializer.Serialize(apiObject, apiObject.GetType());
        using var doc = JsonDocument.Parse(json);
        Assert.Multiple(() =>
        {
            Assert.That(doc.RootElement.GetProperty("url").GetString(), Is.EqualTo("https://videos.example.test/one"));
            Assert.That(doc.RootElement.GetProperty("width").GetInt32(), Is.EqualTo(560));
            Assert.That(doc.RootElement.GetProperty("height").GetInt32(), Is.EqualTo(315));
            Assert.That(doc.RootElement.GetProperty("embedCode").GetString(), Does.Contain("player.example.test/one"));
        });
    }

    private static string Item(string name) =>
        $"{{\"url\":\"https://videos.example.test/{name}\",\"width\":560,\"height\":315,\"preview\":\"<iframe srcdoc=\\\"{name}\\\" src=\\\"https://player.example.test/{name}\\\"></iframe>\"}}";

    private object? ConvertToObject(bool multiple, string? source)
    {
        var propertyType = CreatePropertyType(multiple);
        var inter = _converter.ConvertSourceToIntermediate(Mock.Of<IPublishedElement>(), propertyType, source!, false);
        return _converter.ConvertIntermediateToObject(
            Mock.Of<IPublishedElement>(), propertyType, PropertyCacheLevel.Element, inter!, false);
    }

    private static IPublishedPropertyType CreatePropertyType(bool multiple, string editorAlias = EditorAlias, object? configuration = null)
    {
        var dataType = new PublishedDataType(
            1,
            editorAlias,
            EditorAlias + ".Ui",
            new Lazy<object?>(() => configuration ?? new OEmbedPickerConfiguration { AllowMultiple = multiple }));

        var propertyType = new Mock<IPublishedPropertyType>();
        propertyType.SetupGet(x => x.EditorAlias).Returns(editorAlias);
        propertyType.SetupGet(x => x.Alias).Returns("embed");
        propertyType.SetupGet(x => x.DataType).Returns(dataType);
        return propertyType.Object;
    }
}
