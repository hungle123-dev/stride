ALTER TABLE "order_return_items" ADD CONSTRAINT "order_return_items_quantity_check" CHECK ("quantity" > 0);
