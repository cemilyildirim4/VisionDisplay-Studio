using DisplayConfigurator.Application.DTOs;
using DisplayConfigurator.Domain.Entities;

namespace DisplayConfigurator.Application.Interfaces;

public interface ICampaignCalculationService
{
    Task<CampaignEvaluateResultDto> EvaluateAsync(
        CampaignEvaluateRequestDto request,
        bool requireReward,
        CancellationToken cancellationToken = default);

    Task<CampaignEvaluateResultDto> PreviewForQuoteAsync(
        CampaignEvaluateRequestDto request,
        CancellationToken cancellationToken = default);

    Task<QuoteCampaignSnapshot?> GetSnapshotAsync(
        int quoteId,
        int revision,
        CancellationToken cancellationToken = default);

    Task<QuoteCampaignSnapshot> ApplyToQuoteAsync(
        int quoteId,
        int revision,
        int? userId,
        string customerKey,
        CampaignEvaluateRequestDto request,
        CancellationToken cancellationToken = default);
}
