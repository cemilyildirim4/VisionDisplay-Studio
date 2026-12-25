using DisplayConfigurator.Application.DTOs;
using DisplayConfigurator.Application.Engine;
using DisplayConfigurator.Application.Interfaces;
using DisplayConfigurator.Domain.Entities;

namespace DisplayConfigurator.Infrastructure.Services;

public sealed class CampaignCalculationService : ICampaignCalculationService
{
    private readonly ICampaignRepository _campaigns;
    private readonly ICampaignProductLookup _products;
    private readonly IUsdTryRateSource? _fx;

    public CampaignCalculationService(
        ICampaignRepository campaigns,
        ICampaignProductLookup products,
        IUsdTryRateSource? fx = null)
    {
        _campaigns = campaigns;
        _products = products;
        _fx = fx;
    }

    public async Task<CampaignEvaluateResultDto> EvaluateAsync(
        CampaignEvaluateRequestDto request,
        bool requireReward,
        CancellationToken cancellationToken = default)
    {
        var net = CampaignCalculator.NetSubtotal(request.HardwareSubtotal, request.LaborCost);
        if (request.CampaignId is not > 0)
            throw new CampaignException("Kampanya seçilmedi.");

        var campaign = await _campaigns.GetByIdAsync(request.CampaignId.Value)
            ?? throw new CampaignException("Kampanya bulunamadı.");
        if (!CampaignCalculator.IsLive(campaign, DateTime.UtcNow))
            throw new CampaignException("Kampanya aktif değil veya tarih aralığı dışında.");

        var rate = await ResolveRateAsync(campaign, cancellationToken);
        return await BuildResultAsync(request, campaign, net, rate, requireReward, softReward: !requireReward);
    }

    public async Task<CampaignEvaluateResultDto> PreviewForQuoteAsync(
        CampaignEvaluateRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var net = CampaignCalculator.NetSubtotal(request.HardwareSubtotal, request.LaborCost);
        var campaign = await ResolvePreviewCampaignAsync(request, net, cancellationToken);
        if (campaign is null)
        {
            return new CampaignEvaluateResultDto
            {
                NetSubtotal = net,
                Currency = CampaignCalculator.Usd,
                Qualified = false,
            };
        }

        var rate = await ResolveRateAsync(campaign, cancellationToken, optional: true);
        if (CampaignCalculator.NormalizeCurrency(campaign.Currency) == CampaignCalculator.Try && rate is not > 0)
        {
            return new CampaignEvaluateResultDto
            {
                NetSubtotal = net,
                Currency = campaign.Currency,
                Qualified = false,
                Campaign = PublicCampaign(campaign),
            };
        }

        return await BuildResultAsync(request, campaign, net, rate, requireReward: false, softReward: true);
    }

    public async Task<CampaignSimulateResultDto> SimulateAllAsync(
        ConfigurationResponseDto preview,
        int? rewardOptionId,
        CancellationToken cancellationToken = default)
    {
        var hardware = CampaignCalculator.RoundMoney(preview.HardwareSubtotal);
        var labor = CampaignCalculator.RoundMoney(preview.LaborCost);
        var net = CampaignCalculator.NetSubtotal(hardware, labor);
        var now = DateTime.UtcNow;
        var all = await _campaigns.ListAsync(includeArchived: true, activeOnly: false);
        var items = new List<CampaignSimulateItemDto>(all.Count);
        foreach (var campaign in all.OrderBy(c => c.Id))
        {
            items.Add(await MapSimulateItemAsync(campaign, hardware, labor, rewardOptionId, now, cancellationToken));
        }

        var suggested = await PreviewForQuoteAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = hardware,
            LaborCost = labor,
            RewardOptionId = rewardOptionId,
        }, cancellationToken);

        return new CampaignSimulateResultDto
        {
            CabinId = preview.CabinId,
            CabinModelName = preview.CabinModelName,
            Cols = preview.Cols,
            Rows = preview.Rows,
            PanelCount = preview.Cols * preview.Rows,
            HasMiniPc = preview.HasMiniPc,
            HasUnmetHardwareRequirements = preview.HasUnmetHardwareRequirements,
            UnmetHardwareDetails = preview.UnmetHardwareDetails,
            HardwareBreakdown = preview.HardwareBreakdown,
            HardwareSubtotal = hardware,
            LaborCost = labor,
            LaborCostMultiplier = preview.LaborCostMultiplier,
            ScreenAreaM2 = preview.ScreenAreaM2,
            ExVatTotal = net,
            VatRate = 0m,
            VatAmount = 0m,
            GrandTotal = net,
            Currency = CampaignCalculator.Usd,
            VatNote = CampaignSimulateResultDto.DefaultVatNote,
            SuggestedCampaignId = suggested.Qualified ? suggested.Campaign?.Id : null,
            Campaigns = items,
        };
    }

    public Task<QuoteCampaignSnapshot?> GetSnapshotAsync(
        int quoteId,
        int revision,
        CancellationToken cancellationToken = default) =>
        _campaigns.GetSnapshotAsync(quoteId, revision);

    public async Task<QuoteCampaignSnapshot> ApplyToQuoteAsync(
        int quoteId,
        int revision,
        int? userId,
        string customerKey,
        CampaignEvaluateRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var eval = await EvaluateAsync(request, requireReward: true, cancellationToken);
        if (!eval.Qualified || eval.Campaign is null || eval.Tier is null || eval.SelectedReward is null)
            throw new CampaignException("Kampanya bu teklif tutarına uygulanamıyor.");

        var reward = eval.SelectedReward;
        var snapshot = new QuoteCampaignSnapshot
        {
            QuoteId = quoteId,
            Revision = revision,
            CampaignId = eval.Campaign.Id,
            CampaignName = eval.Campaign.Name,
            CampaignVersion = eval.Campaign.Version,
            TierId = eval.Tier.Id,
            TierName = eval.Tier.Name,
            BasePrice = eval.Tier.BasePrice,
            RewardOptionId = reward.Id,
            ProductKind = reward.ProductKind,
            ProductId = reward.ProductId,
            ProductName = eval.ProductName ?? "",
            ListPrice = eval.ListPrice ?? 0m,
            RewardType = reward.RewardType,
            DiscountType = reward.DiscountType,
            DiscountRate = string.Equals(reward.DiscountType, CampaignDiscountTypes.Percentage, StringComparison.OrdinalIgnoreCase)
                ? reward.DiscountValue
                : null,
            DiscountAmount = eval.DiscountAmount,
            GiftValue = eval.GiftValue,
            CustomerAmount = eval.CustomerAmount,
            AppliedAt = DateTime.UtcNow,
            Currency = eval.Currency,
            FxRate = eval.FxRate,
            NetSubtotal = eval.NetSubtotal,
        };

        var usage = new CampaignUsage
        {
            CampaignId = eval.Campaign.Id,
            QuoteId = quoteId,
            UserId = userId,
            CustomerKey = customerKey,
        };

        return await _campaigns.SaveSnapshotWithUsageAsync(
            snapshot,
            usage,
            eval.Campaign.TotalUsageLimit,
            eval.Campaign.PerCustomerUsageLimit);
    }

    private async Task<CampaignEvaluateResultDto> BuildResultAsync(
        CampaignEvaluateRequestDto request,
        Campaign campaign,
        decimal net,
        decimal? rate,
        bool requireReward,
        bool softReward)
    {
        var netUsd = CampaignCalculator.ToUsd(net, CampaignCalculator.Usd, rate);
        var tier = CampaignCalculator.SelectHighestTier(campaign.Tiers, netUsd, campaign.Currency, rate);
        var nextTier = CampaignCalculator.SelectNextHigherTier(campaign.Tiers, netUsd, campaign.Currency, rate);
        var (changeKind, changeMessage) = DescribeTierChange(campaign, request.PreviousTierId, tier);

        if (tier is null)
        {
            var emptyUpsell = await BuildUpsellAsync(false, null, nextTier, netUsd, campaign, rate);
            var empty = new CampaignEvaluateResultDto
            {
                NetSubtotal = net,
                Currency = campaign.Currency,
                FxRate = rate,
                Qualified = false,
                Campaign = PublicCampaign(campaign),
                ChangeKind = changeKind,
                ChangeMessage = changeMessage,
                NextTier = PublicTier(nextTier),
                AmountToNextTier = emptyUpsell.Amount,
                NextRewardLabel = emptyUpsell.Label,
                UpsellMessage = emptyUpsell.Message,
            };
            await FillNextRewardsAsync(empty, nextTier, net);
            return empty;
        }

        var eligible = tier.Rewards.Where(r => r.IsActive).ToList();
        var selected = PickReward(request.RewardOptionId, eligible, requireReward, softReward, out var autoSelected, out var needsSelection);
        var choices = await MapChoicesAsync(eligible, net);

        decimal listPrice = 0;
        string? productName = null;
        string? productImage = null;
        decimal discount = 0, gift = 0, customer = 0;
        CampaignReward? money = null;
        if (selected is not null)
        {
            var quoteDiscount = CampaignCalculator.IsQuoteDiscount(selected);
            var product = quoteDiscount
                ? null
                : await _products.FindAsync(selected.ProductKind, selected.ProductId);
            if (quoteDiscount)
            {
                listPrice = CampaignCalculator.RoundMoney(net);
                money = CampaignCalculator.ComputeReward(selected, listPrice);
                discount = money.Value.DiscountAmount;
                gift = money.Value.GiftValue;
                customer = money.Value.CustomerAmount;
            }
            else if (product is null || !product.IsActive)
            {
                if (!softReward)
                    throw new CampaignException(product is null ? "Ödül ürünü katalogda bulunamadı." : "Ödül ürünü katalogda pasif.");
                selected = null;
                autoSelected = false;
                needsSelection = eligible.Count > 0;
            }
            else
            {
                listPrice = CampaignCalculator.RoundMoney(product.ListPrice);
                productName = product.Name;
                productImage = product.ImageUrl;
                money = CampaignCalculator.ComputeReward(selected, listPrice);
                discount = money.Value.DiscountAmount;
                gift = money.Value.GiftValue;
                customer = money.Value.CustomerAmount;
            }
        }

        if (selected is null && requireReward)
            throw new CampaignException("Bu kademe için bir ödül alternatifi seçin.");

        var upsell = await BuildUpsellAsync(true, tier, nextTier, netUsd, campaign, rate);
        var result = new CampaignEvaluateResultDto
        {
            NetSubtotal = net,
            Currency = campaign.Currency,
            FxRate = rate,
            Qualified = true,
            Campaign = PublicCampaign(campaign),
            Tier = tier,
            SelectedReward = selected,
            ProductName = productName,
            ProductImageUrl = productImage,
            ListPrice = selected is null ? null : listPrice,
            RewardType = selected?.RewardType,
            DiscountType = money?.DiscountType ?? selected?.DiscountType,
            DiscountRate = money?.DiscountRate,
            DiscountAmount = discount,
            GiftValue = gift,
            CustomerAmount = customer,
            AutoSelected = autoSelected,
            NeedsRewardSelection = needsSelection && selected is null,
            ChangeKind = changeKind,
            ChangeMessage = AppendSelectionHint(changeMessage, needsSelection && selected is null),
            NextTier = PublicTier(nextTier),
            AmountToNextTier = upsell.Amount,
            NextRewardLabel = upsell.Label,
            UpsellMessage = upsell.Message,
            EligibleRewards = eligible,
            RewardChoices = choices,
        };
        await FillNextRewardsAsync(result, nextTier, net);
        return result;
    }

    private async Task FillNextRewardsAsync(CampaignEvaluateResultDto dto, CampaignTier? next, decimal quoteNet)
    {
        if (next is null) return;
        var choices = await MapChoicesAsync(next.Rewards.Where(r => r.IsActive), quoteNet);
        dto.NextRewardChoices = choices;
        var featured = choices.FirstOrDefault(c =>
                string.Equals(c.RewardType, CampaignRewardTypes.Gift, StringComparison.OrdinalIgnoreCase))
            ?? choices.FirstOrDefault();
        dto.NextProductName = string.IsNullOrWhiteSpace(featured?.ProductName)
            ? dto.NextRewardLabel
            : featured.ProductName;
        dto.NextProductImageUrl = featured?.ProductImageUrl;
    }

    private static CampaignRewardOption? PickReward(
        int? rewardOptionId,
        List<CampaignRewardOption> eligible,
        bool requireReward,
        bool softReward,
        out bool autoSelected,
        out bool needsSelection)
    {
        autoSelected = false;
        needsSelection = false;
        CampaignRewardOption? selected = null;
        if (rewardOptionId is > 0)
        {
            selected = eligible.FirstOrDefault(r => r.Id == rewardOptionId.Value);
            if (selected is null && !softReward)
                throw new CampaignException("Seçilen ödül bu kademeye ait değil veya pasif.");
        }

        if (selected is null && eligible.Count == 1)
        {
            selected = eligible[0];
            autoSelected = rewardOptionId is not > 0 || rewardOptionId != selected.Id;
        }
        else if (selected is null)
        {
            needsSelection = eligible.Count > 1;
            if (requireReward && !softReward)
                throw new CampaignException("Bu kademe için bir ödül alternatifi seçin.");
        }

        return selected;
    }

    private async Task<IReadOnlyList<CampaignRewardChoiceDto>> MapChoicesAsync(
        IEnumerable<CampaignRewardOption> rewards,
        decimal? quoteNet = null)
    {
        var list = new List<CampaignRewardChoiceDto>();
        foreach (var reward in rewards)
        {
            var quoteDiscount = CampaignCalculator.IsQuoteDiscount(reward);
            var product = quoteDiscount ? null : await _products.FindAsync(reward.ProductKind, reward.ProductId);
            var price = quoteDiscount
                ? CampaignCalculator.RoundMoney(quoteNet ?? 0m)
                : CampaignCalculator.RoundMoney(product?.ListPrice ?? 0m);
            CampaignReward? money = null;
            if (quoteDiscount || product is not null)
                money = CampaignCalculator.ComputeReward(reward, price);
            list.Add(new CampaignRewardChoiceDto
            {
                Id = reward.Id,
                ProductKind = reward.ProductKind,
                ProductId = reward.ProductId,
                ProductName = quoteDiscount
                    ? CampaignCalculator.DescribeReward(reward, null)
                    : (product?.Name ?? ""),
                ProductImageUrl = product?.ImageUrl,
                ListPrice = price,
                RewardType = reward.RewardType,
                DiscountType = reward.DiscountType,
                DiscountValue = reward.DiscountValue,
                DiscountAmount = money?.DiscountAmount ?? 0m,
                GiftValue = money?.GiftValue ?? 0m,
                CustomerAmount = money?.CustomerAmount ?? 0m,
                IsActive = reward.IsActive && (quoteDiscount || product?.IsActive == true),
            });
        }

        return list;
    }

    private async Task<(decimal? Amount, string? Label, string? Message)> BuildUpsellAsync(
        bool qualified,
        CampaignTier? current,
        CampaignTier? next,
        decimal netUsd,
        Campaign campaign,
        decimal? rate)
    {
        if (next is null) return (null, null, null);
        var nextBaseUsd = CampaignCalculator.ToUsd(next.BasePrice, campaign.Currency, rate);
        var remaining = CampaignCalculator.RemainingToTier(netUsd, nextBaseUsd);
        var label = await NextRewardLabelAsync(next);
        decimal? currentBaseUsd = current is null
            ? null
            : CampaignCalculator.ToUsd(current.BasePrice, campaign.Currency, rate);
        var message = CampaignCalculator.BuildUpsellMessage(
            qualified, currentBaseUsd, next, remaining, label, netUsd);
        return (remaining, label, message);
    }

    private async Task<string?> NextRewardLabelAsync(CampaignTier next)
    {
        var gift = next.Rewards.FirstOrDefault(r => r.IsActive && CampaignCalculator.IsGiftReward(r));
        var option = gift ?? next.Rewards.FirstOrDefault(r => r.IsActive);
        if (option is null) return next.Name;
        var product = CampaignCalculator.IsQuoteDiscount(option)
            ? null
            : await _products.FindAsync(option.ProductKind, option.ProductId);
        return CampaignCalculator.DescribeReward(option, product?.Name);
    }

    private static (string? Kind, string? Message) DescribeTierChange(
        Campaign campaign,
        int? previousTierId,
        CampaignTier? current)
    {
        if (previousTierId is not > 0) return (null, null);
        if (current is not null && current.Id == previousTierId.Value) return (null, null);

        var previous = campaign.Tiers.FirstOrDefault(t => t.Id == previousTierId.Value);
        if (current is null)
        {
            return ("downgrade",
                "Teklif tutarı düştüğü için önceki kademe geçersiz. Kampanya yeniden hesaplandı.");
        }

        if (previous is null)
            return ("upgrade", "Kampanya kademesi güncellendi.");

        if (current.BasePrice > previous.BasePrice || current.SortOrder > previous.SortOrder)
        {
            return ("upgrade",
                "Üst kademeye geçtiniz. Önceki hediye yeni kademenin ödülüyle değiştirildi.");
        }

        return ("downgrade",
            $"Teklif tutarı düştüğü için {CampaignCalculator.FormatUsdMoney(previous.BasePrice)} kademesi geçersiz. {CampaignCalculator.FormatUsdMoney(current.BasePrice)} kademesi yeniden hesaplandı.");
    }

    private static string? AppendSelectionHint(string? message, bool needsSelection)
    {
        if (!needsSelection) return message;
        const string hint = "Yeni ödül seçimi gerekiyor.";
        if (string.IsNullOrWhiteSpace(message)) return hint;
        return message.Contains(hint, StringComparison.Ordinal) ? message : $"{message} {hint}";
    }

    private async Task<CampaignSimulateItemDto> MapSimulateItemAsync(
        Campaign campaign,
        decimal hardware,
        decimal labor,
        int? rewardOptionId,
        DateTime now,
        CancellationToken cancellationToken)
    {
        var notLive = CampaignCalculator.NotLiveReason(campaign, now);
        var usage = campaign.UsageCount;
        var limitHit = campaign.TotalUsageLimit is > 0 && usage >= campaign.TotalUsageLimit.Value;
        var item = new CampaignSimulateItemDto
        {
            Id = campaign.Id,
            Name = campaign.Name,
            Currency = campaign.Currency,
            IsLive = notLive is null,
            Status = CampaignCalculator.LiveStatus(campaign, now),
            Reason = notLive,
            UsageCount = usage,
            TotalUsageLimit = campaign.TotalUsageLimit,
            UsageLimitReached = limitHit,
        };

        if (notLive is not null)
            return item;

        var eval = await PreviewForQuoteAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = hardware,
            LaborCost = labor,
            CampaignId = campaign.Id,
            RewardOptionId = rewardOptionId,
        }, cancellationToken);

        item.Qualified = eval.Qualified;
        item.TierName = eval.Tier?.Name;
        item.TierBasePrice = eval.Tier?.BasePrice;
        item.RewardType = eval.RewardType;
        item.ProductName = eval.ProductName;
        item.ProductImageUrl = eval.ProductImageUrl;
        item.ListPrice = eval.ListPrice;
        item.GiftValue = eval.GiftValue;
        item.DiscountAmount = eval.DiscountAmount;
        item.CustomerAmount = eval.CustomerAmount;
        item.NeedsRewardSelection = eval.NeedsRewardSelection;
        item.AmountToNextTier = eval.AmountToNextTier;
        item.NextRewardLabel = eval.NextRewardLabel;
        item.UpsellMessage = eval.UpsellMessage;
        item.RewardChoices = eval.RewardChoices;
        if (limitHit)
        {
            item.Reason = "Matematiksel olarak uygun; gerçek teklifte toplam kullanım limitine takılır. Simülasyon kotayı tüketmez.";
        }
        else if (!eval.Qualified)
        {
            item.Reason = string.IsNullOrWhiteSpace(eval.UpsellMessage)
                ? "Bu tutar hiçbir kademeye ulaşmıyor."
                : eval.UpsellMessage;
        }
        else if (eval.NeedsRewardSelection)
        {
            item.Reason = "Bu kademede ödül alternatifi seçin.";
        }
        else if (eval.SelectedReward is null)
        {
            item.Reason = "Ödül ürünü katalogda bulunamadı veya pasif.";
        }

        return item;
    }

    private async Task<Campaign?> ResolvePreviewCampaignAsync(
        CampaignEvaluateRequestDto request,
        decimal net,
        CancellationToken cancellationToken)
    {
        if (request.CampaignId is > 0)
        {
            var chosen = await _campaigns.GetByIdAsync(request.CampaignId.Value);
            if (chosen is null || !CampaignCalculator.IsLive(chosen, DateTime.UtcNow))
                return null;
            return chosen;
        }

        var items = await _campaigns.ListAsync(includeArchived: false, activeOnly: true);
        var now = DateTime.UtcNow;
        Campaign? bestQualified = null;
        decimal bestBase = decimal.MinValue;
        Campaign? bestUpsell = null;
        decimal bestRemain = decimal.MaxValue;
        foreach (var campaign in items.Where(c => CampaignCalculator.IsLive(c, now)))
        {
            decimal? rate = null;
            try
            {
                rate = await ResolveRateAsync(campaign, cancellationToken, optional: true);
            }
            catch (CampaignException)
            {
                continue;
            }

            if (CampaignCalculator.NormalizeCurrency(campaign.Currency) == CampaignCalculator.Try && rate is not > 0)
                continue;

            var netUsd = CampaignCalculator.ToUsd(net, CampaignCalculator.Usd, rate);
            var tier = CampaignCalculator.SelectHighestTier(campaign.Tiers, netUsd, campaign.Currency, rate);
            if (tier is not null)
            {
                var baseUsd = CampaignCalculator.ToUsd(tier.BasePrice, campaign.Currency, rate);
                if (bestQualified is null || baseUsd > bestBase)
                {
                    bestQualified = campaign;
                    bestBase = baseUsd;
                }
            }
            else
            {
                var next = CampaignCalculator.SelectNextHigherTier(campaign.Tiers, netUsd, campaign.Currency, rate);
                if (next is null) continue;
                var remain = CampaignCalculator.RemainingToTier(
                    netUsd,
                    CampaignCalculator.ToUsd(next.BasePrice, campaign.Currency, rate));
                if (bestUpsell is null || remain < bestRemain)
                {
                    bestUpsell = campaign;
                    bestRemain = remain;
                }
            }
        }

        return bestQualified ?? bestUpsell;
    }

    private async Task<decimal?> ResolveRateAsync(Campaign campaign, CancellationToken cancellationToken, bool optional = false)
    {
        if (CampaignCalculator.NormalizeCurrency(campaign.Currency) != CampaignCalculator.Try)
            return null;
        var rate = await (_fx?.TryGetAsync(cancellationToken) ?? Task.FromResult<decimal?>(null));
        if (rate is not > 0 && !optional)
            throw new CampaignException("TRY kampanyası için USD/TRY kuru alınamadı.");
        return rate;
    }

    private static Campaign PublicCampaign(Campaign c) => new()
    {
        Id = c.Id,
        Name = c.Name,
        Description = c.Description,
        Currency = c.Currency,
        StartsAt = c.StartsAt,
        EndsAt = c.EndsAt,
        IsActive = c.IsActive,
        IsArchived = c.IsArchived,
        TotalUsageLimit = c.TotalUsageLimit,
        PerCustomerUsageLimit = c.PerCustomerUsageLimit,
        Version = c.Version,
        CreatedAt = c.CreatedAt,
        UpdatedAt = c.UpdatedAt,
        Tiers = c.Tiers,
    };

    private static CampaignTier? PublicTier(CampaignTier? tier) =>
        tier is null
            ? null
            : new CampaignTier
            {
                Id = tier.Id,
                CampaignId = tier.CampaignId,
                Name = tier.Name,
                BasePrice = tier.BasePrice,
                SortOrder = tier.SortOrder,
                Rewards = tier.Rewards,
            };
}
