using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.PropertyEditors;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Tests.Common.Testing;
using Umbraco.Cms.Tests.Integration.Testing;

namespace Dawoe.OEmbedPickerPropertyEditor.Integration.Tests;

/// <summary>
/// Smoke tests that boot Umbraco on SQLite with the package composed in.
/// </summary>
[TestFixture]
[UmbracoTest(Database = UmbracoTestOptions.Database.NewSchemaPerTest)]
internal sealed class PackageBootTests : UmbracoIntegrationTest
{
    [Test]
    public void Umbraco_Boots_With_Package()
    {
        var runtimeState = GetRequiredService<IRuntimeState>();
        var propertyEditors = GetRequiredService<PropertyEditorCollection>();
        var composerNames = GetRequiredService<TypeLoader>()
            .GetTypes<IComposer>()
            .Select(type => type.FullName)
            .ToList();

        Assert.Multiple(() =>
        {
            Assert.That(runtimeState.Level, Is.EqualTo(RuntimeLevel.Run));
            Assert.That(propertyEditors.Select(editor => editor.Alias), Does.Contain("Dawoe.OEmbedPickerPropertyEditor"));
            Assert.That(composerNames, Does.Contain("Dawoe.OEmbedPickerPropertyEditor.Core.OEmbedComposer"));
        });
    }
}
