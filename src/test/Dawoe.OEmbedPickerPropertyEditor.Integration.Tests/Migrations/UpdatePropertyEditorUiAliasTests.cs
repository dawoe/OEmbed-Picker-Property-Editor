using Dawoe.OEmbedPickerPropertyEditor.Core.Migrations;
using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Migrations;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.PropertyEditors;
using Umbraco.Cms.Core.Serialization;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Infrastructure.Migrations.Upgrade;
using Umbraco.Cms.Infrastructure.Persistence.Dtos;
using Umbraco.Cms.Tests.Common.Testing;
using Umbraco.Cms.Tests.Integration.Testing;

namespace Dawoe.OEmbedPickerPropertyEditor.Integration.Tests.Migrations;

/// <summary>
/// Runs the package migration plan against a real database: the 16.0.1 step renames the old property editor UI alias.
/// </summary>
[TestFixture]
[UmbracoTest(Database = UmbracoTestOptions.Database.NewSchemaPerTest)]
internal sealed class UpdatePropertyEditorUiAliasTests : UmbracoIntegrationTest
{
    private const string OldUiAlias = "Dawoe.OEmbedPickerPropertyEditor";
    private const string NewUiAlias = "Dawoe.OEmbedPickerPropertyEditor.Ui";
    private const string StateKey = "Umbraco.Core.Upgrader.State+Dawoe.OEmbedPickerPropertyEditor";

    private int _oEmbedId;
    private int _textBoxId;
    private string? _textBoxUiAlias;

    private IDataTypeService DataTypeService => GetRequiredService<IDataTypeService>();

    private IKeyValueService KeyValueService => GetRequiredService<IKeyValueService>();

    [SetUp]
    public async Task CreateDataTypes()
    {
        var oEmbed = await CreateDataType("OEmbed old", Core.Constants.DataEditorAlias, OldUiAlias);
        var textBox = await CreateDataType("Text box", Constants.PropertyEditors.Aliases.TextBox, "Umb.PropertyEditorUi.TextBox");
        _oEmbedId = oEmbed.Id;
        _textBoxId = textBox.Id;
        _textBoxUiAlias = textBox.EditorUiAlias;
        Assert.That(ReadDataType(_oEmbedId).EditorUiAlias, Is.EqualTo(OldUiAlias), "Precondition: the old UI alias is stored.");

        // Start from the plan's initial state, as on a site that has not run the package migrations yet.
        KeyValueService.SetValue(StateKey, string.Empty);
    }

    [Test]
    public async Task Old_Ui_Alias_Is_Renamed()
    {
        await RunPlan();

        Assert.That(ReadDataType(_oEmbedId).EditorUiAlias, Is.EqualTo(NewUiAlias));
    }

    [Test]
    public async Task Other_DataTypes_Untouched()
    {
        await RunPlan();

        var dataType = ReadDataType(_textBoxId);
        Assert.Multiple(() =>
        {
            Assert.That(dataType.EditorAlias, Is.EqualTo(Constants.PropertyEditors.Aliases.TextBox));
            Assert.That(dataType.EditorUiAlias, Is.EqualTo(_textBoxUiAlias));
        });
    }

    [Test]
    public async Task Running_Twice_Is_Harmless()
    {
        await RunPlan();

        // A second run starts from the stored final state, so nothing is executed again.
        var second = await new Upgrader(new OEmbedMigrationPlan()).ExecuteAsync(
            GetRequiredService<IMigrationPlanExecutor>(),
            ScopeProvider,
            KeyValueService);

        Assert.Multiple(() =>
        {
            Assert.That(second.Successful, Is.True);
            Assert.That(second.Exception, Is.Null);
            Assert.That(ReadDataType(_oEmbedId).EditorUiAlias, Is.EqualTo(NewUiAlias));
        });
    }

    private async Task RunPlan()
    {
        var result = await new Upgrader(new OEmbedMigrationPlan()).ExecuteAsync(
            GetRequiredService<IMigrationPlanExecutor>(),
            ScopeProvider,
            KeyValueService);

        Assert.That(result.Successful, Is.True, result.Exception?.ToString());
        Assert.That(KeyValueService.GetValue(StateKey), Is.EqualTo("16.0.1"));
    }

    // Reads the row the migration writes to, bypassing the data type repository cache.
    private DataTypeDto ReadDataType(int id)
    {
        using var scope = ScopeProvider.CreateScope(autoComplete: true);
        return scope.Database.Query<DataTypeDto>().Where(x => x.NodeId == id).Single();
    }

    private async Task<IDataType> CreateDataType(string name, string editorAlias, string editorUiAlias)
    {
        var editor = GetRequiredService<PropertyEditorCollection>()[editorAlias];
        Assert.That(editor, Is.Not.Null, $"Data editor {editorAlias} is not registered.");

        var dataType = new DataType(editor!, GetRequiredService<IConfigurationEditorJsonSerializer>())
        {
            Name = name,
            EditorUiAlias = editorUiAlias,
        };

        var result = await DataTypeService.CreateAsync(dataType, Constants.Security.SuperUserKey);
        Assert.That(result.Success, Is.True, $"Creating data type {name} failed: {result.Status}");

        return result.Result;
    }
}
