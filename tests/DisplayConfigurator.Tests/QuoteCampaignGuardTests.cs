using DisplayConfigurator.Application.Engine;
using DisplayConfigurator.Domain.Entities;
using Xunit;

namespace DisplayConfigurator.Tests;

public class QuoteCampaignGuardTests
{
    [Fact]
    public void NextRevision_IncrementsSource()
    {
        Assert.Equal(1, QuoteCampaignGuard.NextRevision(null));
        Assert.Equal(2, QuoteCampaignGuard.NextRevision(new Quote { Revision = 1, Status = QuoteCampaignGuard.Pending }));
        Assert.Equal(4, QuoteCampaignGuard.NextRevision(new Quote { Revision = 3, Status = QuoteCampaignGuard.Accepted }));
    }

    [Fact]
    public void PendingSource_AllowsCampaignWithoutAdmin()
    {
        var source = new Quote { Status = QuoteCampaignGuard.Pending, Revision = 1 };
        Assert.Null(QuoteCampaignGuard.BlockCampaignApply(source, isAdmin: false, confirmAcceptedRevision: false));
    }

    [Fact]
    public void AcceptedSource_BlocksDealerCampaign()
    {
        var source = new Quote { Status = QuoteCampaignGuard.Accepted, Revision = 1 };
        var locked = QuoteCampaignGuard.BlockCampaignApply(source, isAdmin: false, confirmAcceptedRevision: false);
        Assert.Equal(QuoteCampaignGuard.AcceptedLockedMessage, locked);
        Assert.Null(QuoteCampaignGuard.BlockCampaignApply(source, isAdmin: true, confirmAcceptedRevision: true));
        Assert.Equal(
            QuoteCampaignGuard.AcceptedLockedMessage,
            QuoteCampaignGuard.BlockCampaignApply(source, isAdmin: true, confirmAcceptedRevision: false));
    }

    [Fact]
    public void NoSource_NeverLocks()
    {
        Assert.Null(QuoteCampaignGuard.BlockCampaignApply(null, isAdmin: false, confirmAcceptedRevision: false));
    }
}
