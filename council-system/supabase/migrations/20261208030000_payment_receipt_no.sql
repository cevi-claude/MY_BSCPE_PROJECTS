-- Optional official receipt number on a payment. Not unique: one OR can cover several charges paid together.
alter table public.payments
  add column receipt_no text check (receipt_no is null or length(trim(receipt_no)) between 1 and 40);
