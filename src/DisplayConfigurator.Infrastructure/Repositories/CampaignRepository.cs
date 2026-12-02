using System.Data;
using Dapper;
using DisplayConfigurator.Application.Engine;
using DisplayConfigurator.Application.Interfaces;
using DisplayConfigurator.Domain.Entities;

namespace DisplayConfigurator.Infrastructure.Repositories;

public sealed class CampaignRepository : ICampaignRepository
{
    private readonly IDbConnectionFactory _connectionFactory;

    private const string CampaignColumns = @"
        id AS Id,
        name AS Name,
        description AS Description,
        currency AS Currency,
        starts_at AS StartsAt,
        ends_at AS EndsAt,
        is_active AS IsActive,
        is_archived AS IsArchived,
        total_usage_limit AS TotalUsageLimit,
        per_customer_usage_limit AS PerCustomerUsageLimit,
        version AS Version,
        created_at AS CreatedAt,
        updated_at AS UpdatedAt";

    private const string TierColumns = @"
        id AS Id,
        campaign_id AS CampaignId,
        name AS Name,
        base_price AS BasePrice,
        sort_order AS SortOrder";

    private const string RewardColumns = @"
        id AS Id,
        campaign_tier_id AS CampaignTierId,
        product_kind AS ProductKind,
        product_id AS ProductId,
        reward_type AS RewardType,
        discount_type AS DiscountType,
        discount_value AS DiscountValue,
        is_active AS IsActive";

    private const string SnapshotColumns = @"
        id AS Id,
        quote_id AS QuoteId,
        revision AS Revision,
        campaign_id AS CampaignId,
        campaign_name AS CampaignName,
        campaign_version AS CampaignVersion,
        tier_id AS TierId,
        tier_name AS TierName,
        base_price AS BasePrice,
        reward_option_id AS RewardOptionId,
        product_kind AS ProductKind,
        product_id AS ProductId,
        product_name AS ProductName,
        list_price AS ListPrice,
        reward_type AS RewardType,
        discount_type AS DiscountType,
        discount_rate AS DiscountRate,
        discount_amount AS DiscountAmount,
        gift_value AS GiftValue,
        customer_amount AS CustomerAmount,
        applied_at AS AppliedAt,
        currency AS Currency,
        fx_rate AS FxRate,
        net_subtotal AS NetSubtotal";

    public CampaignRepository(IDbConnectionFactory connectionFactory)
    {
        _connectionFactory = connectionFactory;
    }

    public async Task<IReadOnlyList<Campaign>> ListAsync(bool includeArchived, bool activeOnly)
    {
        using var connection = await _connectionFactory.CreateConnectionAsync();
        var sql = $@"
            SELECT {CampaignColumns}
            FROM campaigns
            WHERE (@IncludeArchived OR is_archived = false)
              AND (@ActiveOnly = false OR is_active = true)
            ORDER BY created_at DESC, id DESC";
        var campaigns = (await connection.QueryAsync<Campaign>(sql, new
        {
            IncludeArchived = includeArchived,
            ActiveOnly = activeOnly,
        })).ToList();
        await AttachChildrenAsync(connection, campaigns);
        await AttachUsageCountsAsync(connection, campaigns);
        return campaigns;
    }

    public async Task<Campaign?> GetByIdAsync(int id)
    {
        using var connection = await _connectionFactory.CreateConnectionAsync();
        return await GetByIdAsync(connection, id, transaction: null);
    }

    public async Task<Campaign> CreateAsync(Campaign campaign)
    {
        using var connection = await _connectionFactory.CreateConnectionAsync();
        using var tx = connection.BeginTransaction();
        try
        {
            const string insertCampaign = @"
                INSERT INTO campaigns
                (
                    name, description, currency, starts_at, ends_at,
                    is_active, is_archived, total_usage_limit, per_customer_usage_limit,
                    version, created_at, updated_at
                )
                VALUES
                (
                    @Name, @Description, @Currency, @StartsAt, @EndsAt,
                    @IsActive, false, @TotalUsageLimit, @PerCustomerUsageLimit,
                    1, NOW(), NOW()
                )
                RETURNING id;";
            campaign.Id = await connection.ExecuteScalarAsync<int>(insertCampaign, campaign, tx);
            campaign.Version = 1;
            await InsertTiersAsync(connection, tx, campaign);
            var created = await GetByIdAsync(connection, campaign.Id, tx);
            tx.Commit();
            return created!;
        }
        catch
        {
            tx.Rollback();
            throw;
        }
    }

    public async Task<Campaign?> UpdateAsync(Campaign campaign, int expectedVersion)
    {
        using var connection = await _connectionFactory.CreateConnectionAsync();
        using var tx = connection.BeginTransaction();
        try
        {
            const string sql = @"
                UPDATE campaigns
                SET name = @Name,
                    description = @Description,
                    currency = @Currency,
                    starts_at = @StartsAt,
                    ends_at = @EndsAt,
                    is_active = @IsActive,
                    total_usage_limit = @TotalUsageLimit,
                    per_customer_usage_limit = @PerCustomerUsageLimit,
                    version = version + 1,
                    updated_at = NOW()
                WHERE id = @Id AND version = @ExpectedVersion AND is_archived = false";
            var rows = await connection.ExecuteAsync(sql, new
            {
                campaign.Id,
                campaign.Name,
                campaign.Description,
                campaign.Currency,
                campaign.StartsAt,
                campaign.EndsAt,
                campaign.IsActive,
                campaign.TotalUsageLimit,
                campaign.PerCustomerUsageLimit,
                ExpectedVersion = expectedVersion,
            }, tx);
            if (rows == 0)
            {
                tx.Rollback();
                return null;
            }

            await connection.ExecuteAsync(
                "DELETE FROM campaign_tiers WHERE campaign_id = @Id",
                new { campaign.Id },
                tx);
            await InsertTiersAsync(connection, tx, campaign);
            var updated = await GetByIdAsync(connection, campaign.Id, tx);
            tx.Commit();
            return updated;
        }
        catch
        {
            tx.Rollback();
            throw;
        }
    }

    public async Task<bool> SetActiveAsync(int id, bool isActive, int expectedVersion)
    {
        using var connection = await _connectionFactory.CreateConnectionAsync();
        const string sql = @"
            UPDATE campaigns
            SET is_active = @IsActive, version = version + 1, updated_at = NOW()
            WHERE id = @Id AND version = @ExpectedVersion AND is_archived = false";
        var rows = await connection.ExecuteAsync(sql, new { Id = id, IsActive = isActive, ExpectedVersion = expectedVersion });
        return rows > 0;
    }

    public async Task<bool> ArchiveAsync(int id, int expectedVersion)
    {
        using var connection = await _connectionFactory.CreateConnectionAsync();
        const string sql = @"
            UPDATE campaigns
            SET is_archived = true, is_active = false, version = version + 1, updated_at = NOW()
            WHERE id = @Id AND version = @ExpectedVersion";
        var rows = await connection.ExecuteAsync(sql, new { Id = id, ExpectedVersion = expectedVersion });
        return rows > 0;
    }

    public async Task<int> CountUsagesAsync(int campaignId)
    {
        using var connection = await _connectionFactory.CreateConnectionAsync();
        return await connection.ExecuteScalarAsync<int>(
            "SELECT COUNT(1) FROM campaign_usages WHERE campaign_id = @CampaignId",
            new { CampaignId = campaignId });
    }

    public async Task<int> CountUsagesForCustomerAsync(int campaignId, string customerKey)
    {
        using var connection = await _connectionFactory.CreateConnectionAsync();
        return await connection.ExecuteScalarAsync<int>(
            "SELECT COUNT(1) FROM campaign_usages WHERE campaign_id = @CampaignId AND customer_key = @CustomerKey",
            new { CampaignId = campaignId, CustomerKey = customerKey });
    }

    public async Task<QuoteCampaignSnapshot> SaveSnapshotWithUsageAsync(
        QuoteCampaignSnapshot snapshot,
        CampaignUsage usage,
        int? totalUsageLimit,
        int? perCustomerLimit)
    {
        using var connection = await _connectionFactory.CreateConnectionAsync();
        using var tx = connection.BeginTransaction();
        try
        {
            var locked = await connection.QueryFirstOrDefaultAsync<int?>(
                "SELECT id FROM campaigns WHERE id = @CampaignId FOR UPDATE",
                new { usage.CampaignId },
                tx);
            if (locked is null)
                throw new CampaignException("Kampanya bulunamadı.");

            var total = await connection.ExecuteScalarAsync<int>(
                "SELECT COUNT(1) FROM campaign_usages WHERE campaign_id = @CampaignId",
                new { usage.CampaignId },
                tx);
            if (totalUsageLimit is > 0 && total >= totalUsageLimit.Value)
                throw new CampaignException("Kampanya toplam kullanım limitine ulaşıldı.");

            var perCustomer = await connection.ExecuteScalarAsync<int>(
                @"SELECT COUNT(1) FROM campaign_usages
                  WHERE campaign_id = @CampaignId AND customer_key = @CustomerKey",
                new { usage.CampaignId, usage.CustomerKey },
                tx);
            if (perCustomerLimit is > 0 && perCustomer >= perCustomerLimit.Value)
                throw new CampaignException("Bu müşteri için kampanya kullanım limitine ulaşıldı.");

            const string insertSnapshot = @"
                INSERT INTO quote_campaign_snapshots
                (
                    quote_id, revision, campaign_id, campaign_name, campaign_version,
                    tier_id, tier_name, base_price, reward_option_id,
                    product_kind, product_id, product_name, list_price,
                    reward_type, discount_type, discount_rate, discount_amount,
                    gift_value, customer_amount, applied_at, currency, fx_rate, net_subtotal
                )
                VALUES
                (
                    @QuoteId, @Revision, @CampaignId, @CampaignName, @CampaignVersion,
                    @TierId, @TierName, @BasePrice, @RewardOptionId,
                    @ProductKind, @ProductId, @ProductName, @ListPrice,
                    @RewardType, @DiscountType, @DiscountRate, @DiscountAmount,
                    @GiftValue, @CustomerAmount, NOW(), @Currency, @FxRate, @NetSubtotal
                )
                RETURNING id;";
            snapshot.Id = await connection.ExecuteScalarAsync<int>(insertSnapshot, snapshot, tx);

            const string insertUsage = @"
                INSERT INTO campaign_usages (campaign_id, quote_id, user_id, customer_key, created_at)
                VALUES (@CampaignId, @QuoteId, @UserId, @CustomerKey, NOW())
                RETURNING id;";
            usage.Id = await connection.ExecuteScalarAsync<int>(insertUsage, usage, tx);
            tx.Commit();
            snapshot.AppliedAt = DateTime.UtcNow;
            return snapshot;
        }
        catch
        {
            tx.Rollback();
            throw;
        }
    }

    public async Task<QuoteCampaignSnapshot?> GetSnapshotAsync(int quoteId, int revision)
    {
        using var connection = await _connectionFactory.CreateConnectionAsync();
        var sql = $"SELECT {SnapshotColumns} FROM quote_campaign_snapshots WHERE quote_id = @QuoteId AND revision = @Revision";
        return await connection.QueryFirstOrDefaultAsync<QuoteCampaignSnapshot>(sql, new { QuoteId = quoteId, Revision = revision });
    }

    private async Task<Campaign?> GetByIdAsync(IDbConnection connection, int id, IDbTransaction? transaction)
    {
        var sql = $"SELECT {CampaignColumns} FROM campaigns WHERE id = @Id";
        var campaign = await connection.QueryFirstOrDefaultAsync<Campaign>(sql, new { Id = id }, transaction);
        if (campaign is null) return null;
        await AttachChildrenAsync(connection, [campaign], transaction);
        await AttachUsageCountsAsync(connection, [campaign], transaction);
        return campaign;
    }

    private async Task AttachChildrenAsync(
        IDbConnection connection,
        List<Campaign> campaigns,
        IDbTransaction? transaction = null)
    {
        if (campaigns.Count == 0) return;
        var campaignIds = campaigns.Select(c => c.Id).ToArray();
        var tierSql = $"SELECT {TierColumns} FROM campaign_tiers WHERE campaign_id = ANY(@Ids) ORDER BY sort_order, id";
        var tiers = (await connection.QueryAsync<CampaignTier>(tierSql, new { Ids = campaignIds }, transaction)).ToList();
        var byCampaign = tiers.GroupBy(t => t.CampaignId).ToDictionary(g => g.Key, g => g.ToList());

        List<CampaignRewardOption> rewards = [];
        if (tiers.Count > 0)
        {
            var tierIds = tiers.Select(t => t.Id).ToArray();
            var rewardSql = $"SELECT {RewardColumns} FROM campaign_reward_options WHERE campaign_tier_id = ANY(@Ids) ORDER BY id";
            rewards = (await connection.QueryAsync<CampaignRewardOption>(rewardSql, new { Ids = tierIds }, transaction)).ToList();
        }

        var byTier = rewards.GroupBy(r => r.CampaignTierId).ToDictionary(g => g.Key, g => g.ToList());
        foreach (var tier in tiers)
            tier.Rewards = byTier.TryGetValue(tier.Id, out var list) ? list : [];
        foreach (var campaign in campaigns)
            campaign.Tiers = byCampaign.TryGetValue(campaign.Id, out var list) ? list : [];
    }

    private static async Task AttachUsageCountsAsync(
        IDbConnection connection,
        List<Campaign> campaigns,
        IDbTransaction? transaction = null)
    {
        if (campaigns.Count == 0) return;
        const string sql = @"
            SELECT campaign_id AS CampaignId, COUNT(1)::int AS Cnt
            FROM campaign_usages
            WHERE campaign_id = ANY(@Ids)
            GROUP BY campaign_id";
        var rows = await connection.QueryAsync<UsageCountRow>(
            sql,
            new { Ids = campaigns.Select(c => c.Id).ToArray() },
            transaction);
        var map = rows.ToDictionary(r => r.CampaignId, r => r.Cnt);
        foreach (var campaign in campaigns)
            campaign.UsageCount = map.TryGetValue(campaign.Id, out var n) ? n : 0;
    }

    private sealed class UsageCountRow
    {
        public int CampaignId { get; set; }
        public int Cnt { get; set; }
    }

    private static async Task InsertTiersAsync(IDbConnection connection, IDbTransaction tx, Campaign campaign)
    {
        const string insertTier = @"
            INSERT INTO campaign_tiers (campaign_id, name, base_price, sort_order)
            VALUES (@CampaignId, @Name, @BasePrice, @SortOrder)
            RETURNING id;";
        const string insertReward = @"
            INSERT INTO campaign_reward_options
            (campaign_tier_id, product_kind, product_id, reward_type, discount_type, discount_value, is_active)
            VALUES
            (@CampaignTierId, @ProductKind, @ProductId, @RewardType, @DiscountType, @DiscountValue, @IsActive)
            RETURNING id;";

        foreach (var tier in campaign.Tiers.OrderBy(t => t.SortOrder))
        {
            tier.CampaignId = campaign.Id;
            tier.Id = await connection.ExecuteScalarAsync<int>(insertTier, tier, tx);
            foreach (var reward in tier.Rewards)
            {
                reward.CampaignTierId = tier.Id;
                reward.Id = await connection.ExecuteScalarAsync<int>(insertReward, reward, tx);
            }
        }
    }
}
