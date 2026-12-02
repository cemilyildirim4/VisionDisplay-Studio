-- Kademeli teklif kampanyaları.
-- EF Core yok: Dapper + schema_migrations. Katalog silinince snapshot satırları
-- durur (ürün FK yok). Kullanılmış kampanya silinemez (RESTRICT / arşiv).

CREATE TABLE IF NOT EXISTS public.campaigns
(
    id serial PRIMARY KEY,
    name character varying(200) NOT NULL,
    description text,
    currency character varying(3) NOT NULL DEFAULT 'USD',
    starts_at timestamp without time zone,
    ends_at timestamp without time zone,
    is_active boolean NOT NULL DEFAULT true,
    is_archived boolean NOT NULL DEFAULT false,
    total_usage_limit integer,
    per_customer_usage_limit integer,
    version integer NOT NULL DEFAULT 1,
    created_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT campaigns_currency_chk CHECK (currency IN ('USD', 'TRY')),
    CONSTRAINT campaigns_dates_chk CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at >= starts_at),
    CONSTRAINT campaigns_total_limit_chk CHECK (total_usage_limit IS NULL OR total_usage_limit > 0),
    CONSTRAINT campaigns_per_cust_chk CHECK (per_customer_usage_limit IS NULL OR per_customer_usage_limit > 0),
    CONSTRAINT campaigns_version_chk CHECK (version >= 1)
);

CREATE INDEX IF NOT EXISTS idx_campaigns_active
    ON public.campaigns (is_active, is_archived, starts_at, ends_at);

CREATE TABLE IF NOT EXISTS public.campaign_tiers
(
    id serial PRIMARY KEY,
    campaign_id integer NOT NULL,
    name character varying(150) NOT NULL,
    base_price numeric(12,2) NOT NULL,
    sort_order integer NOT NULL DEFAULT 0,
    CONSTRAINT campaign_tiers_campaign_fkey FOREIGN KEY (campaign_id)
        REFERENCES public.campaigns (id) MATCH SIMPLE
        ON UPDATE NO ACTION
        ON DELETE CASCADE,
    CONSTRAINT campaign_tiers_base_chk CHECK (base_price >= 0)
);

CREATE INDEX IF NOT EXISTS idx_campaign_tiers_campaign_id
    ON public.campaign_tiers (campaign_id, sort_order);

CREATE TABLE IF NOT EXISTS public.campaign_reward_options
(
    id serial PRIMARY KEY,
    campaign_tier_id integer NOT NULL,
    product_kind character varying(32) NOT NULL,
    product_id integer NOT NULL,
    reward_type character varying(20) NOT NULL,
    discount_type character varying(20),
    discount_value numeric(12,4),
    is_active boolean NOT NULL DEFAULT true,
    CONSTRAINT cro_tier_fkey FOREIGN KEY (campaign_tier_id)
        REFERENCES public.campaign_tiers (id) MATCH SIMPLE
        ON UPDATE NO ACTION
        ON DELETE CASCADE,
    CONSTRAINT cro_kind_chk CHECK (product_kind IN (
        'cabin', 'mini_pc', 'power_supply', 'patch_cable', 'receiving_card', 'processor')),
    CONSTRAINT cro_reward_chk CHECK (reward_type IN ('Gift', 'Discount')),
    CONSTRAINT cro_discount_chk CHECK (
        (reward_type = 'Gift' AND discount_type IS NULL AND discount_value IS NULL)
        OR (reward_type = 'Discount'
            AND discount_type IN ('Percentage', 'FixedAmount')
            AND discount_value IS NOT NULL
            AND discount_value >= 0
            AND (discount_type <> 'Percentage' OR discount_value <= 100))
    )
);

CREATE INDEX IF NOT EXISTS idx_campaign_reward_tier_id
    ON public.campaign_reward_options (campaign_tier_id);

CREATE TABLE IF NOT EXISTS public.campaign_usages
(
    id serial PRIMARY KEY,
    campaign_id integer NOT NULL,
    quote_id integer,
    user_id integer,
    customer_key character varying(200) NOT NULL,
    created_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT campaign_usages_campaign_fkey FOREIGN KEY (campaign_id)
        REFERENCES public.campaigns (id) MATCH SIMPLE
        ON UPDATE NO ACTION
        ON DELETE RESTRICT,
    CONSTRAINT campaign_usages_quote_fkey FOREIGN KEY (quote_id)
        REFERENCES public.quotes (id) MATCH SIMPLE
        ON UPDATE NO ACTION
        ON DELETE SET NULL,
    CONSTRAINT campaign_usages_user_fkey FOREIGN KEY (user_id)
        REFERENCES public.users (id) MATCH SIMPLE
        ON UPDATE NO ACTION
        ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_campaign_usages_campaign_id
    ON public.campaign_usages (campaign_id);
CREATE INDEX IF NOT EXISTS idx_campaign_usages_customer
    ON public.campaign_usages (campaign_id, customer_key);
CREATE INDEX IF NOT EXISTS idx_campaign_usages_quote_id
    ON public.campaign_usages (quote_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_campaign_usages_quote_unique
    ON public.campaign_usages (quote_id)
    WHERE quote_id IS NOT NULL;

-- Teklif revizyonuna bağlı dondurulmuş kampanya. Katalog/kampanya silinse de kalır.
CREATE TABLE IF NOT EXISTS public.quote_campaign_snapshots
(
    id serial PRIMARY KEY,
    quote_id integer NOT NULL,
    revision integer NOT NULL DEFAULT 1,
    campaign_id integer,
    campaign_name character varying(200) NOT NULL,
    campaign_version integer NOT NULL,
    tier_id integer,
    tier_name character varying(150) NOT NULL,
    base_price numeric(12,2) NOT NULL,
    reward_option_id integer,
    product_kind character varying(32) NOT NULL,
    product_id integer NOT NULL,
    product_name character varying(200) NOT NULL,
    list_price numeric(12,2) NOT NULL,
    reward_type character varying(20) NOT NULL,
    discount_type character varying(20),
    discount_rate numeric(12,4),
    discount_amount numeric(12,2) NOT NULL DEFAULT 0,
    gift_value numeric(12,2) NOT NULL DEFAULT 0,
    customer_amount numeric(12,2) NOT NULL DEFAULT 0,
    applied_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    currency character varying(3) NOT NULL,
    fx_rate numeric(12,6),
    net_subtotal numeric(12,2) NOT NULL,
    CONSTRAINT qcs_quote_fkey FOREIGN KEY (quote_id)
        REFERENCES public.quotes (id) MATCH SIMPLE
        ON UPDATE NO ACTION
        ON DELETE CASCADE,
    CONSTRAINT qcs_campaign_fkey FOREIGN KEY (campaign_id)
        REFERENCES public.campaigns (id) MATCH SIMPLE
        ON UPDATE NO ACTION
        ON DELETE SET NULL,
    CONSTRAINT qcs_quote_revision_uq UNIQUE (quote_id, revision)
);

CREATE INDEX IF NOT EXISTS idx_quote_campaign_snapshots_quote
    ON public.quote_campaign_snapshots (quote_id, revision);
