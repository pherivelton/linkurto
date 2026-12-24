import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateClicks1798140160496 implements MigrationInterface {
  name = 'CreateClicks1798140160496';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "clicks" ("id" SERIAL NOT NULL, "linkId" integer NOT NULL, "referrer" character varying(253), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_7765d7ffdeb0ed2675651020814" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c76efc3ab0955564afdc65268e" ON "clicks"  ("linkId", "createdAt") `,
    );
    await queryRunner.query(
      `ALTER TABLE "clicks" ADD CONSTRAINT "FK_160968a52da8c4ca7ac1032a087" FOREIGN KEY ("linkId") REFERENCES "links"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "clicks" DROP CONSTRAINT "FK_160968a52da8c4ca7ac1032a087"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_c76efc3ab0955564afdc65268e"`,
    );
    await queryRunner.query(`DROP TABLE "clicks"`);
  }
}
