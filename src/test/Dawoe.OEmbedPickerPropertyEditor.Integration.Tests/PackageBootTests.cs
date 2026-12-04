using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.DependencyInjection;
using Umbraco.Cms.Core.PropertyEditors;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Tests.Common.Testing;
using Umbraco.Cms.Tests.Integration.Testing;

namespace Dawoe.OEmbedPickerPropertyEditor.Integration.Tests;

/// <summary>
/// Smoke tests that boot Umbraco on SQLite with the package composed in.
/// </summary>
/// <remarks>
/// <c>Boot = true</c> starts the real Umbraco runtime, which publishes <c>UmbracoApplicationStartingNotification</c>.
/// By default the test base replaces the runtime with a mock, so startup handlers such as the migration runner never run.
/// </remarks>
[TestFixture]
[UmbracoTest(Database = UmbracoTestOptions.Database.NewSchemaPerTest, Boot = true)]
internal sealed class PackageBootTests : UmbracoIntegrationTest
{
    // UmbracoIntegrationTest does not run composers by itself; a real site does.
    protected override void CustomTestSetup(IUmbracoBuilder builder) => builder.AddComposers();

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

    [Test]
    public void Migration_Plan_Runs_At_Boot() =>
        Assert.That(
            GetRequiredService<IKeyValueService>().GetValue("Umbraco.Core.Upgrader.State+Dawoe.OEmbedPickerPropertyEditor"),
            Is.EqualTo("16.0.1"));
}
