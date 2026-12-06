-- Public demo board flag
ALTER TABLE "boards" ADD COLUMN "isDemo" BOOLEAN NOT NULL DEFAULT false;
