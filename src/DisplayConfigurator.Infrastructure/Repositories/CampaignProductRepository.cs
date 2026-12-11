using Dapper;
using DisplayConfigurator.Application.Interfaces;
using DisplayConfigurator.Domain.Entities;

namespace DisplayConfigurator.Infrastructure.Repositories;

public sealed class CampaignProductRepository : ICampaignProductRepository
{
    private readonly IDbConnectionFactory _db;

    private const string Columns = @"
        id AS Id,
        name AS Name,
        description AS Description,
        category AS Category,
        model AS Model,
        image_url AS ImageUrl,
        list_price AS ListPrice,
        is_active AS IsActive,
        is_archived AS IsArchived,
        created_at AS CreatedAt,
        updated_at AS UpdatedAt";

    public CampaignProductRepository(IDbConnectionFactory db) => _db = db;

    public async Task<IReadOnlyList<CampaignProduct>> ListAsync(bool includeArchived, bool activeOnly)
    {
        using var conn = await _db.CreateConnectionAsync();
        var sql = $"""
            SELECT {Columns}
            FROM campaign_products
            WHERE (@includeArchived OR is_archived = false)
              AND (NOT @activeOnly OR (is_active = true AND is_archived = false))
            ORDER BY name ASC, id ASC
            """;
        var rows = await conn.QueryAsync<CampaignProduct>(sql, new { includeArchived, activeOnly });
        return rows.ToList();
    }

    public async Task<CampaignProduct?> GetByIdAsync(int id)
    {
        using var conn = await _db.CreateConnectionAsync();
        return await conn.QueryFirstOrDefaultAsync<CampaignProduct>(
            $"SELECT {Columns} FROM campaign_products WHERE id = @id",
            new { id });
    }

    public async Task<CampaignProduct> CreateAsync(CampaignProduct product)
    {
        using var conn = await _db.CreateConnectionAsync();
        const string sql = """
            INSERT INTO campaign_products
                (name, description, category, model, image_url, list_price, is_active, is_archived, created_at, updated_at)
            VALUES
                (@Name, @Description, @Category, @Model, @ImageUrl, @ListPrice, @IsActive, false, NOW(), NOW())
            RETURNING id
            """;
        product.Id = await conn.ExecuteScalarAsync<int>(sql, product);
        return (await GetByIdAsync(product.Id))!;
    }

    public async Task<CampaignProduct?> UpdateAsync(CampaignProduct product)
    {
        using var conn = await _db.CreateConnectionAsync();
        const string sql = """
            UPDATE campaign_products SET
                name = @Name,
                description = @Description,
                category = @Category,
                model = @Model,
                image_url = @ImageUrl,
                list_price = @ListPrice,
                is_active = @IsActive,
                updated_at = NOW()
            WHERE id = @Id AND is_archived = false
            """;
        var n = await conn.ExecuteAsync(sql, product);
        return n == 0 ? null : await GetByIdAsync(product.Id);
    }

    public async Task<bool> SetActiveAsync(int id, bool isActive)
    {
        using var conn = await _db.CreateConnectionAsync();
        var n = await conn.ExecuteAsync(
            """
            UPDATE campaign_products
            SET is_active = @isActive, updated_at = NOW()
            WHERE id = @id AND is_archived = false
            """,
            new { id, isActive });
        return n > 0;
    }

    public async Task<bool> ArchiveAsync(int id)
    {
        using var conn = await _db.CreateConnectionAsync();
        var n = await conn.ExecuteAsync(
            """
            UPDATE campaign_products
            SET is_archived = true, is_active = false, updated_at = NOW()
            WHERE id = @id AND is_archived = false
            """,
            new { id });
        return n > 0;
    }
}
