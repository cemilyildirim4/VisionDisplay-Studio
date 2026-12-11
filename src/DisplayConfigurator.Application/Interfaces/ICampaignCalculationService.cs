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

    /// <summary>
    /// Teklif/PDF/kullanım yazmadan tüm kampanyaları mevcut motorla değerlendirir.
    /// </summary>
    Task<CampaignSimulateResultDto> SimulateAllAsync(
        ConfigurationResponseDto preview,
        int? rewardOptionId,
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
