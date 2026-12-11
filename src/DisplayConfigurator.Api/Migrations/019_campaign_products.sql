-- Kampanya hediye/indirim ürünleri. Teknik donanım kataloğundan ayrıdır
-- (modül, PSU, alıcı kart, patch, işlemci, Mini PC burada yoktur).
-- Ödül satırında ürün FK yok: snapshot, katalog arşivlense de durur.

CREATE TABLE IF NOT EXISTS public.campaign_products
(
    id serial PRIMARY KEY,
    name character varying(200) NOT NULL,
    description text,
    category character varying(80),
    model character varying(120),
    image_url text,
    list_price numeric(12,2) NOT NULL DEFAULT 0,
    is_active boolean NOT NULL DEFAULT true,
    is_archived boolean NOT NULL DEFAULT false,
    created_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT campaign_products_name_chk CHECK (btrim(name) <> ''),
    CONSTRAINT campaign_products_price_chk CHECK (list_price >= 0)
);

CREATE INDEX IF NOT EXISTS idx_campaign_products_active
    ON public.campaign_products (is_archived, is_active, name);

ALTER TABLE public.campaign_reward_options DROP CONSTRAINT IF EXISTS cro_kind_chk;
ALTER TABLE public.campaign_reward_options ADD CONSTRAINT cro_kind_chk CHECK (product_kind IN (
    'cabin', 'mini_pc', 'power_supply', 'patch_cable', 'receiving_card', 'processor', 'campaign_product'));
