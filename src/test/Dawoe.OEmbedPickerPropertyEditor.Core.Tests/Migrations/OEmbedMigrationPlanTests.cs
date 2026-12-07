using Dawoe.OEmbedPickerPropertyEditor.Core.Migrations;

namespace Dawoe.OEmbedPickerPropertyEditor.Core.Tests.Migrations;

[TestFixture]
public class OEmbedMigrationPlanTests
{
    [Test]
    public void Name_Is_Package_Alias() =>
        Assert.That(new OEmbedMigrationPlan().Name, Is.EqualTo("Dawoe.OEmbedPickerPropertyEditor"));

    [Test]
    public void FinalState_Is_16_0_1() =>
        Assert.That(new OEmbedMigrationPlan().FinalState, Is.EqualTo("16.0.1"));
}
