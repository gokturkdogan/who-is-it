CREATE TABLE "processed_commands" (
	"oda_id" text NOT NULL,
	"islem_kimligi" text NOT NULL,
	"oturum_ozeti" text NOT NULL,
	"govde_ozeti" text NOT NULL,
	"revision" bigint NOT NULL,
	"hata_kodu" text,
	"olusturma" timestamp with time zone DEFAULT now() NOT NULL,
	"bitis" timestamp with time zone NOT NULL,
	CONSTRAINT "processed_commands_oda_id_islem_kimligi_pk" PRIMARY KEY("oda_id","islem_kimligi"),
	CONSTRAINT "processed_commands_kimlik_uzunlugu" CHECK (length("processed_commands"."islem_kimligi") between 8 and 64)
);
--> statement-breakpoint
CREATE TABLE "room_invites" (
	"ozet" text PRIMARY KEY NOT NULL,
	"oda_id" text NOT NULL,
	"olusturma" timestamp with time zone DEFAULT now() NOT NULL,
	"bitis" timestamp with time zone NOT NULL,
	"kullanildi" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "room_players" (
	"oda_id" text NOT NULL,
	"koltuk" text NOT NULL,
	"oturum_ozeti" text NOT NULL,
	"hazir" boolean DEFAULT false NOT NULL,
	"rovans" boolean DEFAULT false NOT NULL,
	"katilma" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "room_players_oda_id_koltuk_pk" PRIMARY KEY("oda_id","koltuk"),
	CONSTRAINT "room_players_koltuk_gecerli" CHECK ("room_players"."koltuk" in ('a','b'))
);
--> statement-breakpoint
CREATE TABLE "rooms" (
	"id" text PRIMARY KEY NOT NULL,
	"asama" text NOT NULL,
	"revision" bigint NOT NULL,
	"katalog_surumu" text NOT NULL,
	"oyun" jsonb NOT NULL,
	"olusturma" timestamp with time zone DEFAULT now() NOT NULL,
	"son_kullanim" timestamp with time zone DEFAULT now() NOT NULL,
	"bitis" timestamp with time zone NOT NULL,
	CONSTRAINT "rooms_asama_gecerli" CHECK ("rooms"."asama" in ('bekleme','hazirlik','oynaniyor','sonuc','kapali')),
	CONSTRAINT "rooms_revision_pozitif" CHECK ("rooms"."revision" > 0)
);
--> statement-breakpoint
ALTER TABLE "processed_commands" ADD CONSTRAINT "processed_commands_oda_id_rooms_id_fk" FOREIGN KEY ("oda_id") REFERENCES "public"."rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_invites" ADD CONSTRAINT "room_invites_oda_id_rooms_id_fk" FOREIGN KEY ("oda_id") REFERENCES "public"."rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_players" ADD CONSTRAINT "room_players_oda_id_rooms_id_fk" FOREIGN KEY ("oda_id") REFERENCES "public"."rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "processed_commands_bitis_idx" ON "processed_commands" USING btree ("bitis");--> statement-breakpoint
CREATE UNIQUE INDEX "room_invites_tek_acik" ON "room_invites" USING btree ("oda_id") WHERE "room_invites"."kullanildi" is null;--> statement-breakpoint
CREATE INDEX "room_invites_bitis_idx" ON "room_invites" USING btree ("bitis");--> statement-breakpoint
CREATE UNIQUE INDEX "room_players_oturum_tekil" ON "room_players" USING btree ("oda_id","oturum_ozeti");--> statement-breakpoint
CREATE INDEX "rooms_bitis_idx" ON "rooms" USING btree ("bitis");