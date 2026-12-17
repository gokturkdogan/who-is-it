CREATE TABLE "rate_limits" (
	"anahtar" text NOT NULL,
	"pencere" timestamp with time zone NOT NULL,
	"sayi" integer NOT NULL,
	CONSTRAINT "rate_limits_anahtar_pencere_pk" PRIMARY KEY("anahtar","pencere")
);
--> statement-breakpoint
ALTER TABLE "room_invites" ADD COLUMN "kullanan_oturum_ozeti" text;--> statement-breakpoint
ALTER TABLE "rooms" ADD COLUMN "kurulum_ozeti" text;--> statement-breakpoint
CREATE INDEX "rate_limits_pencere_idx" ON "rate_limits" USING btree ("pencere");--> statement-breakpoint
CREATE UNIQUE INDEX "rooms_kurulum_tekil" ON "rooms" USING btree ("kurulum_ozeti");