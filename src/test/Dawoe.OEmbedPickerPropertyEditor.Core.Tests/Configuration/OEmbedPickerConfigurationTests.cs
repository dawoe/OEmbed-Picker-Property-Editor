using Dawoe.OEmbedPickerPropertyEditor.Core.Configuration;
using Moq;
using Umbraco.Cms.Core.IO;
using Umbraco.Cms.Infrastructure.Serialization;

namespace Dawoe.OEmbedPickerPropertyEditor.Core.Tests.Configuration;

[TestFixture]
public class OEmbedPickerConfigurationTests
{
    [Test]
    public void AllowMultiple_Defaults_To_False() =>
        Assert.That(new OEmbedPickerConfiguration().AllowMultiple, Is.False);

    [Test]
    public void ConfigurationEditor_Maps_allowMultiple()
    {
        var editor = new OEmbedPickerConfigurationEditor(Mock.Of<IIOHelper>());
        var serializer = new SystemTextConfigurationEditorJsonSerializer(new DefaultJsonSerializerEncoderFactory());

        var result = editor.ToConfigurationObject(new Dictionary<string, object> { ["allowMultiple"] = true }, serializer);

        Assert.That(result, Is.TypeOf<OEmbedPickerConfiguration>());
        Assert.That(((OEmbedPickerConfiguration)result).AllowMultiple, Is.True);
    }
}
