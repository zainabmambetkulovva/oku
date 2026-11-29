-- CreateTable
CREATE TABLE "store_reviews" (
    "id" TEXT NOT NULL,
    "author_name" VARCHAR(120) NOT NULL,
    "text" VARCHAR(1000) NOT NULL,
    "reviewed_at" DATE NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "store_reviews_is_active_reviewed_at_idx" ON "store_reviews"("is_active", "reviewed_at");

-- Отзывы покупателей о магазине, переданные владельцем магазина
INSERT INTO "store_reviews" ("id", "author_name", "text", "reviewed_at", "updated_at") VALUES
  (gen_random_uuid()::text, 'Айгерим Д', 'Все можно найти да и дешево, девочки молодцы', '2026-09-20', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'adilet amirbekov', 'читайте книг ребята', '2026-08-03', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'Siuzana Ryskulbekova', 'Oku_24 китепканасы эң сонун китепкана, ичинде иштеген эже, байкелер да сылык,иштерине так мыкты адистер.', '2026-03-15', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'Жумакул Ысакбек кызы', 'Оку24 китепканасы эң сонун, эстетикалык жактан абдан жагымдуу. Китептер абдан көп. Бул мен эң жакшы көргөн сонун китепканалардын бири.❤️', '2026-03-07', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'Ayana', 'Эн мыкты китеп', '2026-03-02', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'W Эркинбекова', 'Комфортная место 😍👍🏻', '2026-02-28', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'Дайыр Токтомушов', 'Мыкты китеп', '2026-02-23', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'Хамза Хамзаев', 'Оку_24 мыкты китеп дүкөн👍🏻', '2025-12-09', CURRENT_TIMESTAMP);
