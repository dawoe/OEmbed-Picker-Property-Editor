using System.Text.Json;
using Dawoe.OEmbedPickerPropertyEditor.Core.Models;
using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Cache;
using Umbraco.Cms.Core.DependencyInjection;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Models.PublishedContent;
using Umbraco.Cms.Core.Notifications;
using Umbraco.Cms.Core.PropertyEditors;
using Umbraco.Cms.Core.PublishedCache;
using Umbraco.Cms.Core.Serialization;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Core.Sync;
using Umbraco.Cms.Tests.Common.Builders;
using Umbraco.Cms.Tests.Common.Builders.Extensions;
using Umbraco.Cms.Tests.Common.Testing;
using Umbraco.Cms.Tests.Integration.Testing;

namespace Dawoe.OEmbedPickerPropertyEditor.Integration.Tests;

/// <summary>
/// Saves and publishes content with OEmbed picker values and reads them back from the published cache, both as the
/// strongly typed models and as Delivery API values.
/// </summary>
[TestFixture]
[UmbracoTest(Database = UmbracoTestOptions.Database.NewSchemaPerTest)]
internal sealed class PublishedValueTests : UmbracoIntegrationTest
{
    private const string SingleAlias = "single";
    private const string MultipleAlias = "multiple";

    private const string FirstUrl = "https://video.example.test/watch/first";
    private const string FirstPreview = "<iframe src=\"https://video.example.test/embed/first\" width=\"560\" height=\"315\"></iframe>";
    private const string SecondUrl = "https://video.example.test/watch/second";
    private const string SecondPreview = "<iframe src=\"https://video.example.test/embed/second\" width=\"640\" height=\"360\"></iframe>";

    private static readonly string SingleValue = JsonSerializer.Serialize(new[]
    {
        new { url = FirstUrl, width = 560, height = 315, preview = FirstPreview },
    });

    // The second item stores width as a string and height as null, as older stored values may do.
    private static readonly string MultipleValue =
        "[" +
        JsonSerializer.Serialize(new { url = FirstUrl, width = 560, height = 315, preview = FirstPreview }) +
        "," +
        JsonSerializer.Serialize(new { url = SecondUrl, width = "640", height = (int?)null, preview = SecondPreview }) +
        "]";

    private Guid _filledKey;
    private Guid _emptyKey;
    private Guid _unsetKey;
    private Guid _corruptKey;

    private IPublishedContentCache PublishedContentCache => GetRequiredService<IPublishedContentCache>();

    protected override void CustomTestSetup(IUmbracoBuilder builder)
    {
        // Publishing must refresh the caches the published content cache reads (see LocalServerMessenger).
        builder.Services.AddUnique<IServerMessenger, LocalServerMessenger>();
        builder.AddNotificationHandler<ContentTreeChangeNotification, ContentTreeChangeDistributedCacheNotificationHandler>();
    }

    [SetUp]
    public async Task CreateContent()
    {
        var singleDataType = await CreateDataType("OEmbed single", false);
        var multipleDataType = await CreateDataType("OEmbed multiple", true);

        var contentType = new ContentTypeBuilder()
            .WithAlias("oEmbedTest")
            .WithName("OEmbed test")
            .WithAllowAsRoot(true)
            .AddPropertyGroup()
                .WithAlias("content")
                .WithName("Content")
                .WithSupportsPublishing(true)
                .AddPropertyType()
                    .WithAlias(SingleAlias)
                    .WithName("Single")
                    .WithPropertyEditorAlias(Core.Constants.DataEditorAlias)
                    .WithValueStorageType(ValueStorageType.Ntext)
                    .WithDataTypeId(singleDataType.Id)
                    .Done()
                .AddPropertyType()
                    .WithAlias(MultipleAlias)
                    .WithName("Multiple")
                    .WithPropertyEditorAlias(Core.Constants.DataEditorAlias)
                    .WithValueStorageType(ValueStorageType.Ntext)
                    .WithDataTypeId(multipleDataType.Id)
                    .Done()
                .Done()
            .Build();

        var contentTypeResult = await GetRequiredService<IContentTypeService>().CreateAsync(contentType, Constants.Security.SuperUserKey);
        Assert.That(contentTypeResult.Success, Is.True, $"Creating the content type failed: {contentTypeResult.Result}");

        // Filled: one item in single, two in multiple.
        _filledKey = CreatePublishedContent(contentType, "Filled", content =>
        {
            content.SetValue(SingleAlias, SingleValue);
            content.SetValue(MultipleAlias, MultipleValue);
        });

        // Empty: single never set, multiple holds the empty array the editor stores after removing all items.
        _emptyKey = CreatePublishedContent(contentType, "Empty", content => content.SetValue(MultipleAlias, "[]"));

        // Unset: neither property ever set, so both sources are null.
        _unsetKey = CreatePublishedContent(contentType, "Unset", _ => { });

        // Corrupt: stored text that cannot be read (truncated JSON in single, plain text in multiple).
        _corruptKey = CreatePublishedContent(contentType, "Corrupt", content =>
        {
            content.SetValue(SingleAlias, "[{");
            content.SetValue(MultipleAlias, "hello");
        });
    }

    [Test]
    public async Task Single_Is_OEmbedItem()
    {
        var content = await GetPublishedContent(_filledKey);

        var value = content.GetProperty(SingleAlias)!.GetValue();

        Assert.That(value, Is.InstanceOf<OEmbedItem>());
        var item = (OEmbedItem)value!;
        Assert.Multiple(() =>
        {
            Assert.That(item.Url, Is.EqualTo(FirstUrl));
            Assert.That(item.Width, Is.EqualTo(560));
            Assert.That(item.Height, Is.EqualTo(315));
            Assert.That(item.EmbedCode.ToString(), Is.EqualTo(FirstPreview));
        });
    }

    [Test]
    public async Task Multiple_Is_Two_Items_In_Order()
    {
        var content = await GetPublishedContent(_filledKey);

        var value = content.GetProperty(MultipleAlias)!.GetValue();

        Assert.That(value, Is.InstanceOf<IEnumerable<OEmbedItem>>());
        var items = ((IEnumerable<OEmbedItem>)value!).ToList();
        Assert.That(items, Has.Count.EqualTo(2));
        Assert.Multiple(() =>
        {
            Assert.That(items[0].Url, Is.EqualTo(FirstUrl));
            Assert.That(items[1].Url, Is.EqualTo(SecondUrl));
            Assert.That(items[1].Width, Is.EqualTo(640));
            Assert.That(items[1].Height, Is.EqualTo(0));
            Assert.That(items[1].EmbedCode.ToString(), Is.EqualTo(SecondPreview));
        });
    }

    [Test]
    public async Task Unfilled_Property_HasValue_Is_False()
    {
        var empty = await GetPublishedContent(_emptyKey);
        var filled = await GetPublishedContent(_filledKey);

        Assert.Multiple(() =>
        {
            Assert.That(empty.GetProperty(SingleAlias)!.HasValue(), Is.False, "single, never set");
            Assert.That(empty.GetProperty(MultipleAlias)!.HasValue(), Is.False, "multiple, stored as []");
            Assert.That(filled.GetProperty(SingleAlias)!.HasValue(), Is.True, "single, filled");
            Assert.That(filled.GetProperty(MultipleAlias)!.HasValue(), Is.True, "multiple, filled");
        });
    }

    [Test]
    public async Task Corrupt_Property_HasValue_Is_False()
    {
        var corrupt = await GetPublishedContent(_corruptKey);

        Assert.Multiple(() =>
        {
            Assert.That(corrupt.GetProperty(SingleAlias)!.HasValue(), Is.False, "single, truncated JSON");
            Assert.That(corrupt.GetProperty(SingleAlias)!.GetValue(), Is.Null, "single value");
            Assert.That(corrupt.GetProperty(MultipleAlias)!.HasValue(), Is.False, "multiple, plain text");
            Assert.That((IEnumerable<OEmbedItem>)corrupt.GetProperty(MultipleAlias)!.GetValue()!, Is.Empty, "multiple value");
        });
    }

    [Test]
    public async Task DeliveryApi_Output_Has_EmbedCode()
    {
        var content = await GetPublishedContent(_filledKey);

        var value = content.GetProperty(SingleAlias)!.GetDeliveryApiValue(false);

        Assert.That(value, Is.Not.Null);
        using var json = JsonDocument.Parse(JsonSerializer.Serialize<object>(value!));
        var root = json.RootElement;
        Assert.Multiple(() =>
        {
            Assert.That(root.GetProperty("url").GetString(), Is.EqualTo(FirstUrl));
            Assert.That(root.GetProperty("width").GetInt32(), Is.EqualTo(560));
            Assert.That(root.GetProperty("height").GetInt32(), Is.EqualTo(315));
            Assert.That(root.GetProperty("embedCode").GetString(), Is.EqualTo(FirstPreview));
        });
    }

    [Test]
    public async Task DeliveryApi_Empty_Single_Is_Null()
    {
        var content = await GetPublishedContent(_emptyKey);

        Assert.That(content.GetProperty(SingleAlias)!.GetDeliveryApiValue(false), Is.Null);
    }

    [TestCase("Empty", Description = "multiple stored as []")]
    [TestCase("Unset", Description = "multiple never set")]
    public async Task DeliveryApi_Empty_Multiple_Is_Empty_Array(string document)
    {
        var content = await GetPublishedContent(document == "Empty" ? _emptyKey : _unsetKey);

        var value = content.GetProperty(MultipleAlias)!.GetDeliveryApiValue(false);

        Assert.That(value, Is.Not.Null);
        Assert.That(JsonSerializer.Serialize<object>(value!), Is.EqualTo("[]"));
    }

    private async Task<IDataType> CreateDataType(string name, bool allowMultiple)
    {
        var editor = GetRequiredService<PropertyEditorCollection>()[Core.Constants.DataEditorAlias];
        Assert.That(editor, Is.Not.Null, "The OEmbed picker data editor is not registered.");

        var dataType = new DataType(editor!, GetRequiredService<IConfigurationEditorJsonSerializer>())
        {
            Name = name,
            EditorUiAlias = "Dawoe.OEmbedPickerPropertyEditor.Ui",
            ConfigurationData = new Dictionary<string, object> { ["allowMultiple"] = allowMultiple },
        };

        var result = await GetRequiredService<IDataTypeService>().CreateAsync(dataType, Constants.Security.SuperUserKey);
        Assert.That(result.Success, Is.True, $"Creating data type {name} failed: {result.Status}");

        return result.Result;
    }

    private Guid CreatePublishedContent(IContentType contentType, string name, Action<IContent> setValues)
    {
        var contentService = GetRequiredService<IContentService>();
        var content = new ContentBuilder()
            .WithContentType(contentType)
            .WithName(name)
            .WithParentId(Constants.System.Root)
            .Build();
        setValues(content);

        var saved = contentService.Save(content);
        Assert.That(saved.Success, Is.True, $"Saving {name} failed: {saved.Result}");

        var published = contentService.Publish(content, ["*"]);
        Assert.That(published.Success, Is.True, $"Publishing {name} failed: {published.Result}");

        return content.Key;
    }

    private async Task<IPublishedContent> GetPublishedContent(Guid key)
    {
        var content = await PublishedContentCache.GetByIdAsync(key);
        Assert.That(content, Is.Not.Null, $"Content {key} is not in the published cache.");

        return content!;
    }
}
