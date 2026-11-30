ALTER TABLE "Pedido"
ADD COLUMN "quantidade" INTEGER NOT NULL DEFAULT 1,
ADD CONSTRAINT "Pedido_quantidade_intervalo" CHECK ("quantidade" BETWEEN 1 AND 99);
