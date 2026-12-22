CREATE TABLE tlm_stock_scope (marker TEXT PRIMARY KEY);
INSERT INTO tlm_stock_scope VALUES ('tolimoli-release-qa-v1');
INSERT INTO catalog_info(product_id,title) VALUES
 ('QA-LOTION','Test Lotion'),('QA-SOAP','Test Soap'),('QA-PACK','Test bundle'),('QA-BOX','Test gift box');
INSERT INTO return_stock(product_id,variant_id,qty) VALUES
 ('QA-LOTION','rose',24),('QA-LOTION','plain',12),('QA-SOAP','',24),('QA-BOX','',3);
ALTER TABLE checkout_receipts ADD COLUMN intent TEXT NOT NULL DEFAULT '';
