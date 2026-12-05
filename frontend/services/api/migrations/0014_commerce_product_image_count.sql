ALTER TABLE public.commerce_products
    ADD COLUMN image_count integer,
    ADD CONSTRAINT ck_commerce_products_image_count CHECK (image_count IS NULL OR image_count >= 0);
